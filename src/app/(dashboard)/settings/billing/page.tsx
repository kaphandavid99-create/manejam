import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { Badge } from "@/components/ui/badge";
import { CheckInvoiceButton, CheckoutPanel } from "@/components/settings/checkout-panel";
import { CheckoutReturn } from "@/components/settings/checkout-return";
import { listProviders } from "@/lib/payments";
import { daysUntil, formatDate, formatMoney } from "@/lib/utilities/format";

export const metadata = { title: "Billing" };

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ checkout?: string; failed?: string }> }) {
  const { organization, organizationId } = await requireTenant("billing:manage");
  const sp = await searchParams;
  const checkoutInvoiceId = typeof sp.checkout === "string" && sp.checkout.length <= 60 ? sp.checkout : null;
  const [sub, plans, invoices, members] = await Promise.all([
    db.subscription.findUnique({ where: { organizationId }, include: { plan: true } }),
    db.subscriptionPlan.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    db.invoice.findMany({ where: { organizationId }, orderBy: { issuedAt: "desc" }, take: 20 }),
    db.organizationMember.count({ where: { organizationId, isActive: true } }),
  ]);
  const fmt = (d: Date) => formatDate(d, organization.timezone, organization.dateFormat);

  return (
    <div className="space-y-8">
      {checkoutInvoiceId && <CheckoutReturn invoiceId={checkoutInvoiceId} failed={sp.failed === "1"} />}
      <section className="rounded-xl border bg-card p-6">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-semibold">{sub?.plan.name ?? "No plan"}</h2>
          {sub && <Badge variant="secondary">{sub.status.toLowerCase()}</Badge>}
        </div>
        {sub?.status === "TRIALING" && sub.trialEndsAt && (
          <p className="mt-1 text-sm text-muted-foreground">Trial ends {fmt(sub.trialEndsAt)} ({daysUntil(sub.trialEndsAt)} days left)</p>
        )}
        {sub && (
          <p className="mt-3 text-sm text-muted-foreground">
            Users: {members} / {sub.plan.maxUsers ?? "unlimited"}
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">Available plans</h2>
        <CheckoutPanel
          providers={listProviders()}
          plans={plans.map((p) => ({
            code: p.code, name: p.name, current: p.id === sub?.planId,
            monthly: p.priceMonthly.gt(0) ? formatMoney(p.priceMonthly.toString(), p.currency) : null,
            yearly: p.priceYearly.gt(0) ? formatMoney(p.priceYearly.toString(), p.currency) : null,
          }))}
        />
        {sub?.currentPeriodEnd && sub.status === "ACTIVE" && <p className="text-xs text-muted-foreground">Current period ends {fmt(sub.currentPeriodEnd)}.</p>}
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">Invoices</h2>
        {invoices.length === 0 ? (
          <p className="rounded-xl border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">No invoices yet.</p>
        ) : (
          <div className="divide-y rounded-xl border bg-card text-sm">
            {invoices.map((i) => (
              <div key={i.id} className="space-y-1 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>{i.number} · {fmt(i.issuedAt)}{i.paymentMethod ? ` · ${i.paymentMethod.replace("_", " ").toLowerCase()}` : ""}</span>
                  <span className="flex items-center gap-2">
                    {formatMoney(i.amount.toString(), i.currency)} <Badge variant="secondary">{i.status.toLowerCase()}</Badge>
                    {i.status === "OPEN" && i.paymentMethod !== "BANK_TRANSFER" && i.providerRef && <CheckInvoiceButton id={i.id} />}
                  </span>
                </div>
                {i.status === "OPEN" && i.paymentMethod === "BANK_TRANSFER" && (
                  <p className="text-xs text-muted-foreground">Transfer using reference {i.number}. {process.env.BANK_TRANSFER_DETAILS} We activate your plan once we confirm receipt.</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
