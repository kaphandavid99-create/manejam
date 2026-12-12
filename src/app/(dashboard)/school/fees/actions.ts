"use server";

import { revalidatePath } from "next/cache";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { fail, firstIssue, parseDateOnly, UserError, type ActionResult } from "@/lib/actions";
import { feeStructureSchema, paymentSchema } from "@/lib/validation/school";

export async function createFeeStructure(input: unknown): Promise<ActionResult<{ assigned: number }>> {
  try {
    const { user, organizationId } = await requireTenant("fees:write");
    const p = feeStructureSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;

    const [year, term, klass] = await Promise.all([
      db.academicYear.findFirst({ where: { id: d.academicYearId, organizationId }, select: { id: true } }),
      d.termId ? db.term.findFirst({ where: { id: d.termId, organizationId, academicYearId: d.academicYearId }, select: { id: true } }) : null,
      d.classId ? db.schoolClass.findFirst({ where: { id: d.classId, organizationId, deletedAt: null }, select: { id: true } }) : null,
    ]);
    if (!year) return { ok: false, error: "Academic year not found" };
    if (d.termId && !term) return { ok: false, error: "Term not found for that year" };
    if (d.classId && !klass) return { ok: false, error: "Class not found" };

    const assigned = await db.$transaction(async (tx) => {
      const fs = await tx.feeStructure.create({
        data: {
          organizationId, name: d.name, amount: new Prisma.Decimal(d.amount), academicYearId: year.id,
          termId: term?.id ?? null, classId: klass?.id ?? null, dueDate: d.dueDate ? parseDateOnly(d.dueDate) : null,
        },
      });
      const enrollments = await tx.enrollment.findMany({
        where: { organizationId, academicYearId: year.id, ...(klass ? { classId: klass.id } : {}), student: { status: "ACTIVE", deletedAt: null } },
        select: { studentId: true },
      });
      const res = await tx.studentFee.createMany({
        data: enrollments.map((e) => ({ organizationId, studentId: e.studentId, feeStructureId: fs.id, amountDue: fs.amount })),
        skipDuplicates: true,
      });
      await tx.auditLog.create({ data: { organizationId, userId: user.id, action: "fee_structure.created", entity: "FeeStructure", entityId: fs.id } });
      return res.count;
    });

    revalidatePath("/school/fees");
    return { ok: true, assigned };
  } catch (err) {
    return fail(err);
  }
}

export async function recordPayment(input: unknown): Promise<ActionResult<{ receipt: string }>> {
  try {
    const { user, organizationId } = await requireTenant("fees:write");
    const p = paymentSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    const amount = new Prisma.Decimal(d.amount).toDecimalPlaces(2);
    if (amount.lte(0)) return { ok: false, error: "Amount must be greater than zero" };

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const receipt = await db.$transaction(async (tx) => {
          const fee = await tx.studentFee.findFirst({ where: { id: d.studentFeeId, organizationId } });
          if (!fee) throw new UserError("Fee record not found");
          if (fee.status === "WAIVED") throw new UserError("This fee has been waived.");
          const outstanding = fee.amountDue.minus(fee.discount).minus(fee.scholarship).minus(fee.amountPaid);
          if (amount.gt(outstanding)) throw new UserError(`Amount exceeds the outstanding balance (${outstanding.toString()}).`);

          const count = await tx.payment.count({ where: { organizationId } });
          const number = `RCT-${new Date().getFullYear()}-${String(count + 1 + attempt).padStart(6, "0")}`;
          const pay = await tx.payment.create({
            data: { organizationId, studentFeeId: fee.id, receiptNumber: number, amount, method: d.method, reference: d.reference || null, recordedById: user.id },
          });
          // Increment atomically, then re-check the invariant so concurrent payments can't overpay.
          const updated = await tx.studentFee.update({ where: { id: fee.id }, data: { amountPaid: { increment: amount } } });
          const remaining = updated.amountDue.minus(updated.discount).minus(updated.scholarship).minus(updated.amountPaid);
          if (remaining.lt(0)) throw new UserError("Amount exceeds the outstanding balance.");
          await tx.studentFee.update({ where: { id: fee.id }, data: { status: remaining.eq(0) ? "PAID" : "PARTIAL" } });
          await tx.auditLog.create({ data: { organizationId, userId: user.id, action: "payment.recorded", entity: "Payment", entityId: pay.id } });
          return number;
        });
        revalidatePath("/school/fees");
        revalidatePath("/dashboard");
        return { ok: true, receipt };
      } catch (err) {
        const clash = err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
        if (!clash || attempt === 2) throw err;
      }
    }
    return { ok: false, error: "Could not generate a receipt number. Try again." };
  } catch (err) {
    return fail(err);
  }
}
