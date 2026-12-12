"use server";

import { revalidatePath } from "next/cache";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { logAudit } from "@/lib/services/audit";
import { fail, firstIssue, type ActionResult } from "@/lib/actions";
import { partySchema } from "@/lib/validation/business";

export async function createCustomer(input: unknown): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("customers:write");
    const p = partySchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    const c = await db.customer.create({
      data: { organizationId, name: d.name, email: d.email || null, phone: d.phone || null, address: d.address || null, creditLimit: new Prisma.Decimal(d.creditLimit ?? 0) },
    });
    await logAudit({ organizationId, userId: user.id, action: "customer.created", entity: "Customer", entityId: c.id });
    revalidatePath("/business/customers");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteCustomer(id: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("customers:write");
    const res = await db.customer.updateMany({ where: { id, organizationId, deletedAt: null }, data: { deletedAt: new Date() } });
    if (res.count === 0) return { ok: false, error: "Customer not found" };
    await logAudit({ organizationId, userId: user.id, action: "customer.deleted", entity: "Customer", entityId: id });
    revalidatePath("/business/customers");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}
