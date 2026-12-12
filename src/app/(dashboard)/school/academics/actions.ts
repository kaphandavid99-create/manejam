"use server";

import { revalidatePath } from "next/cache";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/services/audit";
import { fail, firstIssue, parseDateOnly, type ActionResult } from "@/lib/actions";
import { academicYearSchema, classSchema, termSchema } from "@/lib/validation/school";

export async function createAcademicYear(input: unknown): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("academics:write");
    const p = academicYearSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    await db.$transaction(async (tx) => {
      if (d.isCurrent) await tx.academicYear.updateMany({ where: { organizationId }, data: { isCurrent: false } });
      const y = await tx.academicYear.create({
        data: { organizationId, name: d.name, startDate: parseDateOnly(d.startDate), endDate: parseDateOnly(d.endDate), isCurrent: d.isCurrent },
      });
      await tx.auditLog.create({ data: { organizationId, userId: user.id, action: "academic_year.created", entity: "AcademicYear", entityId: y.id } });
    });
    revalidatePath("/school/academics");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function createTerm(input: unknown): Promise<ActionResult> {
  try {
    const { organizationId } = await requireTenant("academics:write");
    const p = termSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    const year = await db.academicYear.findFirst({ where: { id: d.academicYearId, organizationId }, select: { id: true } });
    if (!year) return { ok: false, error: "Academic year not found" };
    await db.term.create({
      data: { organizationId, academicYearId: year.id, name: d.name, startDate: parseDateOnly(d.startDate), endDate: parseDateOnly(d.endDate) },
    });
    revalidatePath("/school/academics");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function createClass(input: unknown): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("academics:write");
    const p = classSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const c = await db.schoolClass.create({ data: { organizationId, ...p.data } });
    await logAudit({ organizationId, userId: user.id, action: "class.created", entity: "SchoolClass", entityId: c.id });
    revalidatePath("/school/academics");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteClass(id: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("academics:write");
    const inUse = await db.enrollment.count({ where: { organizationId, classId: id } });
    if (inUse > 0) return { ok: false, error: "This class has enrolled students and can't be deleted." };
    const res = await db.schoolClass.updateMany({ where: { id, organizationId, deletedAt: null }, data: { deletedAt: new Date() } });
    if (res.count === 0) return { ok: false, error: "Class not found" };
    await logAudit({ organizationId, userId: user.id, action: "class.deleted", entity: "SchoolClass", entityId: id });
    revalidatePath("/school/academics");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}
