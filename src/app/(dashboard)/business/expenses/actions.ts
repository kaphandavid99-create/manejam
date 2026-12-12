"use server";

import { revalidatePath } from "next/cache";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { logAudit } from "@/lib/services/audit";
import { fail, firstIssue, parseDateOnly, type ActionResult } from "@/lib/actions";
import { expenseSchema } from "@/lib/validation/business";

export async function createExpense(input: unknown): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("expenses:write");
    const p = expenseSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    const name = d.categoryName?.trim();
    const category = name
      ? await db.expenseCategory.upsert({ where: { organizationId_name: { organizationId, name } }, update: {}, create: { organizationId, name } })
      : null;
    const e = await db.expense.create({
      data: {
        organizationId, categoryId: category?.id ?? null, description: d.description, amount: new Prisma.Decimal(d.amount).toDecimalPlaces(2),
        incurredAt: parseDateOnly(d.incurredAt), recurrence: d.recurrence, createdById: user.id,
      },
    });
    await logAudit({ organizationId, userId: user.id, action: "expense.created", entity: "Expense", entityId: e.id });
    revalidatePath("/business/expenses");
    revalidatePath("/business/finance");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteExpense(id: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("expenses:write");
    const res = await db.expense.updateMany({ where: { id, organizationId, deletedAt: null }, data: { deletedAt: new Date() } });
    if (res.count === 0) return { ok: false, error: "Expense not found" };
    await logAudit({ organizationId, userId: user.id, action: "expense.deleted", entity: "Expense", entityId: id });
    revalidatePath("/business/expenses");
    revalidatePath("/business/finance");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}
