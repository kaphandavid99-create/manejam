"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { fail, firstIssue, type ActionResult } from "@/lib/actions";
import { logAudit } from "@/lib/services/audit";
import { settleInvoice } from "@/lib/services/billing";

const idSchema = z.string().min(1).max(40);

export async function setOrganizationStatus(input: unknown): Promise<ActionResult> {
  try {
    const admin = await requirePlatformAdmin();
    const p = z.object({ id: idSchema, status: z.enum(["ACTIVE", "SUSPENDED"]) }).safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    await db.organization.update({ where: { id: p.data.id }, data: { status: p.data.status } });
    await logAudit({ organizationId: p.data.id, userId: admin.id, action: `admin.org.${p.data.status.toLowerCase()}`, entity: "Organization", entityId: p.data.id });
    revalidatePath("/admin/organizations");
    return { ok: true };
  } catch (err) { return fail(err); }
}

export async function grantPlan(input: unknown): Promise<ActionResult> {
  try {
    const admin = await requirePlatformAdmin();
    const p = z.object({ organizationId: idSchema, planCode: z.string().min(1).max(40), days: z.coerce.number().int().min(1).max(3660) }).safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const plan = await db.subscriptionPlan.findUnique({ where: { code: p.data.planCode } });
    if (!plan) return { ok: false, error: "Plan not found" };
    const now = new Date();
    const end = new Date(now.getTime() + p.data.days * 86_400_000);
    await db.subscription.upsert({
      where: { organizationId: p.data.organizationId },
      create: { organizationId: p.data.organizationId, planId: plan.id, status: "ACTIVE", currentPeriodStart: now, currentPeriodEnd: end },
      update: { planId: plan.id, status: "ACTIVE", trialEndsAt: null, currentPeriodStart: now, currentPeriodEnd: end },
    });
    await logAudit({ organizationId: p.data.organizationId, userId: admin.id, action: "admin.plan.grant", entity: "Subscription", metadata: { plan: plan.code, days: p.data.days } });
    revalidatePath("/admin/organizations");
    return { ok: true };
  } catch (err) { return fail(err); }
}

const optInt = z.union([z.literal(""), z.coerce.number().int().min(0)]).transform((v) => (v === "" ? null : v));

export async function updatePlan(input: unknown): Promise<ActionResult> {
  try {
    const admin = await requirePlatformAdmin();
    const p = z.object({
      id: idSchema,
      priceMonthly: z.coerce.number().min(0).max(1e9),
      priceYearly: z.coerce.number().min(0).max(1e9),
      maxUsers: optInt, maxStudents: optInt, maxProducts: optInt,
      isActive: z.boolean(),
    }).safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const { id, ...data } = p.data;
    await db.subscriptionPlan.update({ where: { id }, data });
    await logAudit({ userId: admin.id, action: "admin.plan.update", entity: "SubscriptionPlan", entityId: id });
    revalidatePath("/admin/plans");
    return { ok: true };
  } catch (err) { return fail(err); }
}

export async function markInvoicePaid(invoiceId: string): Promise<ActionResult> {
  try {
    const admin = await requirePlatformAdmin();
    const id = idSchema.safeParse(invoiceId);
    if (!id.success) return { ok: false, error: "Invalid invoice" };
    const r = await settleInvoice(id.data, { userId: admin.id, source: "admin" });
    if (!r.settled) return { ok: false, error: "Invoice is not open." };
    revalidatePath("/admin/invoices");
    return { ok: true };
  } catch (err) { return fail(err); }
}
