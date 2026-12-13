"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { getProvider } from "@/lib/payments";
import { refreshInvoice } from "@/lib/services/billing";
import { nextNumber } from "@/lib/services/inventory";
import { logAudit } from "@/lib/services/audit";
import { rateLimit } from "@/lib/services/rate-limit";
import { fail, firstIssue, UserError, type ActionResult } from "@/lib/actions";

const checkoutSchema = z.object({
  planCode: z.string().min(1),
  period: z.enum(["MONTHLY", "YEARLY"]),
  method: z.enum(["MTN_MOMO", "QUATAPAY", "ORANGE_MONEY", "CARD", "BANK_TRANSFER"]),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
});

export async function startCheckout(input: unknown): Promise<ActionResult<{ message: string; checkoutUrl?: string }>> {
  try {
    const { user, organization, organizationId } = await requireTenant("billing:manage");
    const p = checkoutSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    if (!rateLimit(`checkout:${organizationId}`, 10, 10 * 60_000)) return { ok: false, error: "Too many payment attempts. Wait a few minutes." };

    const plan = await db.subscriptionPlan.findFirst({ where: { code: p.data.planCode, isActive: true } });
    if (!plan) return { ok: false, error: "Plan not found" };
    // Price always comes from the database, never from the client.
    const price = p.data.period === "YEARLY" ? plan.priceYearly : plan.priceMonthly;
    if (price.lte(0)) return { ok: false, error: `${plan.name} has custom pricing. Contact us to upgrade.` };

    const provider = getProvider(p.data.method);
    if (!provider || !provider.isConfigured()) return { ok: false, error: provider ? `${provider.label} is not available yet. ${provider.setupHint}` : "Unknown payment method" };

    // One open checkout per organization keeps retries from piling up invoices.
    await db.invoice.updateMany({ where: { organizationId, status: "OPEN", planId: { not: null } }, data: { status: "VOID" } });

    let invoice;
    for (let attempt = 0; attempt < 3 && !invoice; attempt++) {
      try {
        const count = await db.invoice.count({ where: { organizationId } });
        invoice = await db.invoice.create({
          data: { organizationId, number: nextNumber("SUB", count, attempt), amount: price, currency: plan.currency, paymentMethod: p.data.method, planId: plan.id, period: p.data.period },
        });
      } catch (err) {
        if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") || attempt === 2) throw err;
      }
    }
    if (!invoice) throw new UserError("Could not create the invoice. Try again.");

    const base = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
    const https = base.startsWith("https://") ? base : null;
    const webhookPath = provider.id === "MTN_MOMO" ? "mtn-momo" : provider.id === "QUATAPAY" ? "quatapay" : null;
    const hosted = provider.id === "QUATAPAY" && https;
    let res;
    try {
      res = await provider.initiate({
        amount: price.toDecimalPlaces(0).toString(), currency: plan.currency, reference: invoice.number,
        description: `${plan.name} plan (${p.data.period.toLowerCase()}) - ${organization.name}`, payerPhone: p.data.phone || undefined,
        callbackUrl: https && webhookPath ? `${https}/api/webhooks/payments/${webhookPath}` : undefined,
        ...(hosted ? {
          returnUrl: `${https}/settings/billing?checkout=${invoice.id}`,
          cancelUrl: `${https}/settings/billing?checkout=${invoice.id}&failed=1`,
          failureUrl: `${https}/settings/billing?checkout=${invoice.id}&failed=1`,
        } : {}),
      });
    } catch (err) {
      await db.invoice.update({ where: { id: invoice.id }, data: { status: "VOID" } });
      throw err;
    }
    await db.invoice.update({ where: { id: invoice.id }, data: { providerRef: res.providerRef } });
    await logAudit({ organizationId, userId: user.id, action: "billing.checkout_started", entity: "Invoice", entityId: invoice.id, metadata: { plan: plan.code, method: provider.id } });
    revalidatePath("/settings/billing");
    return { ok: true, message: res.message, checkoutUrl: res.checkoutUrl };
  } catch (err) {
    return fail(err);
  }
}

export async function checkInvoice(invoiceId: string): Promise<ActionResult<{ status: string }>> {
  try {
    const { organizationId } = await requireTenant("billing:manage");
    const r = await refreshInvoice(invoiceId, organizationId);
    revalidatePath("/settings/billing");
    revalidatePath("/", "layout");
    if (r.status === "VOID") return { ok: false, error: r.reason ? `Payment failed: ${r.reason}` : "Payment failed or was canceled." };
    return { ok: true, status: r.status };
  } catch (err) {
    return fail(err);
  }
}
