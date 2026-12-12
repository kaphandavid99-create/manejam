import { db } from "@/lib/db";
import { getProvider, computePeriodEnd } from "@/lib/payments";
import { notifyPermission } from "@/lib/services/notifications";

type Settled = { settled: boolean; organizationId?: string };

/**
 * Marks an invoice paid and activates its plan. Safe to call repeatedly (checkout polling,
 * webhooks and admin confirmation can race): only the call that flips OPEN -> PAID applies the plan.
 */
export async function settleInvoice(invoiceId: string, actor: { userId?: string; source: string }): Promise<Settled> {
  const result = await db.$transaction(async (tx) => {
    const claimed = await tx.invoice.updateMany({ where: { id: invoiceId, status: "OPEN" }, data: { status: "PAID", paidAt: new Date() } });
    if (claimed.count === 0) return null;
    const inv = await tx.invoice.findUniqueOrThrow({ where: { id: invoiceId } });
    if (!inv.planId || (inv.period !== "MONTHLY" && inv.period !== "YEARLY")) return { organizationId: inv.organizationId, planName: null };

    const plan = await tx.subscriptionPlan.findUniqueOrThrow({ where: { id: inv.planId } });
    const existing = await tx.subscription.findUnique({ where: { organizationId: inv.organizationId } });
    const now = new Date();
    const keepsPeriod = existing?.status === "ACTIVE" && existing.planId === inv.planId;
    const end = computePeriodEnd(now, keepsPeriod ? existing.currentPeriodEnd : null, inv.period);
    const data = { planId: plan.id, status: "ACTIVE" as const, trialEndsAt: null, currentPeriodStart: now, currentPeriodEnd: end, cancelAtPeriodEnd: false };
    await tx.subscription.upsert({ where: { organizationId: inv.organizationId }, update: data, create: { organizationId: inv.organizationId, ...data } });
    await tx.auditLog.create({
      data: { organizationId: inv.organizationId, userId: actor.userId ?? null, action: "billing.invoice_paid", entity: "Invoice", entityId: inv.id, metadata: { plan: plan.code, period: inv.period, source: actor.source } },
    });
    return { organizationId: inv.organizationId, planName: plan.name };
  });
  if (!result) return { settled: false };
  if (result.planName) {
    await notifyPermission(result.organizationId, "billing:manage", { title: "Payment received", body: `Your ${result.planName} plan is now active.`, href: "/settings/billing" });
  }
  return { settled: true, organizationId: result.organizationId };
}

/** Asks the payment provider for the invoice's latest status and applies it. */
export async function refreshInvoice(invoiceId: string, organizationId?: string): Promise<{ status: "PAID" | "OPEN" | "VOID"; reason?: string }> {
  const inv = await db.invoice.findFirst({ where: { id: invoiceId, ...(organizationId ? { organizationId } : {}) } });
  if (!inv) throw new Error("Invoice not found");
  if (inv.status === "PAID") return { status: "PAID" };
  if (inv.status === "VOID") return { status: "VOID" };
  const provider = inv.paymentMethod ? getProvider(inv.paymentMethod) : undefined;
  if (!provider || !inv.providerRef) return { status: "OPEN" };

  const res = await provider.verify(inv.providerRef);
  if (res.status === "SUCCEEDED") {
    await settleInvoice(inv.id, { source: `provider:${provider.id}` });
    return { status: "PAID" };
  }
  if (res.status === "FAILED") {
    await db.invoice.updateMany({ where: { id: inv.id, status: "OPEN" }, data: { status: "VOID" } });
    return { status: "VOID", reason: res.reason };
  }
  return { status: "OPEN" };
}
