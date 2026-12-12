import Link from "next/link";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { roleHasPermission } from "@/lib/permissions";
import { formatMoney, lastNDays, startOfCurrentMonth } from "@/lib/utilities/format";
import { Button } from "@/components/ui/button";
import { BusinessScene } from "@/components/three-scenes";
import { DeckCard, DeckHero, HeroStat, MiniStat, QuickAction } from "@/components/dashboard/deck";
import { RankedBars } from "@/components/dashboard/business-charts";
import { CustomersManager } from "@/components/business/customers-manager";

export const metadata = { title: "Customers" };

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default async function CustomersPage() {
  const { organization: org, organizationId, role } = await requireTenant("customers:read");
  const canWrite = roleHasPermission(role, "customers:write");
  const days14 = lastNDays(14);
  const monthStart = startOfCurrentMonth();

  const [customers, sales, customerCount, newThisMonth, recentSignups] = await Promise.all([
    db.customer.findMany({ where: { organizationId, deletedAt: null }, orderBy: { name: "asc" }, take: 300 }),
    db.sale.groupBy({ by: ["customerId"], where: { organizationId, customerId: { not: null }, status: { in: ["COMPLETED", "PARTIALLY_REFUNDED"] } }, _sum: { total: true, amountPaid: true } }),
    db.customer.count({ where: { organizationId, deletedAt: null } }),
    db.customer.count({ where: { organizationId, deletedAt: null, createdAt: { gte: monthStart } } }),
    db.customer.findMany({ where: { organizationId, deletedAt: null, createdAt: { gte: days14[0] } }, select: { createdAt: true } }),
  ]);
  const money = (v: { toString(): string }) => formatMoney(v.toString(), org.currency);
  const owed = (id: string) => {
    const s = sales.find((x) => x.customerId === id)?._sum;
    return s?.total && s.amountPaid ? s.total.minus(s.amountPaid) : s?.total ?? null;
  };

  // Receivables across all customers (from the groupBy sums above)
  const owedById = new Map<string, { name: string; amount: number }>();
  const nameById = new Map(customers.map((c) => [c.id, c.name]));
  let receivable = 0;
  let debtors = 0;
  for (const s of sales) {
    if (!s.customerId) continue;
    const t = s._sum.total;
    const p = s._sum.amountPaid;
    const due = t ? (p ? t.minus(p) : t) : null;
    if (!due || due.lte(0)) continue;
    const n = Number(due.toString());
    receivable += n;
    debtors += 1;
    const prev = owedById.get(s.customerId);
    owedById.set(s.customerId, { name: nameById.get(s.customerId) ?? "Customer", amount: (prev?.amount ?? 0) + n });
  }
  const topDebtors = [...owedById.values()].sort((a, b) => b.amount - a.amount).slice(0, 5);

  const signupSpark: number[] = [];
  const signupMap = new Map<string, number>();
  for (const c of recentSignups) {
    const k = dayKey(c.createdAt);
    signupMap.set(k, (signupMap.get(k) ?? 0) + 1);
  }
  for (const d of days14) signupSpark.push(signupMap.get(dayKey(d)) ?? 0);
  const signups14 = signupSpark.reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="Business command deck"
        title={
          <>
            Customers
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
          </>
        }
        subtitle="Directory, credit limits and outstanding balances for every customer."
        actions={
          <>
            <Button size="sm" variant="secondary" className="gap-1.5" render={<Link href="/business/sales" />}>
              Sales history
            </Button>
            {roleHasPermission(role, "pos:use") && (
              <Button size="sm" className="gap-1.5" render={<Link href="/business/pos" />}>
                Open POS
              </Button>
            )}
          </>
        }
        stats={
          <>
            <HeroStat
              label="Total customers"
              value={customerCount.toLocaleString()}
              hint={`${newThisMonth.toLocaleString()} added this month`}
              spark={signupSpark}
            />
            <HeroStat
              label="Outstanding balances"
              value={formatMoney(String(receivable), org.currency)}
              hint={`${debtors.toLocaleString()} customer${debtors === 1 ? "" : "s"} in debt`}
            />
            <HeroStat
              label="New this month"
              value={newThisMonth.toLocaleString()}
              hint={`${signups14.toLocaleString()} signups in last 14 days`}
            />
            <HeroStat
              label="Credit limits"
              value={formatMoney(String(customers.reduce((s, c) => s + Number(c.creditLimit.toString()), 0)), org.currency)}
              hint="Across listed customers"
            />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          <QuickAction href="/business/pos">Point of sale</QuickAction>
          <QuickAction href="/business/sales">Sales</QuickAction>
          <QuickAction href="/business/products">Products</QuickAction>
          <QuickAction href="/business/finance">Finance</QuickAction>
        </div>
      </DeckHero>

      <BusinessScene className="h-28 w-full overflow-hidden rounded-2xl border bg-gradient-to-r from-accent/60 via-transparent to-transparent sm:h-32" />

      {/* ── Bento analytics ───────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-3">
        <DeckCard
          index="01 / Receivables"
          title="Top debtors"
          subtitle="Outstanding balances by customer"
          className="lg:col-span-2"
        >
          {topDebtors.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No outstanding customer balances.</p>
          ) : (
            <>
              <RankedBars data={topDebtors.map((d) => ({ label: d.name, value: d.amount }))} />
              <div className="mt-4 grid grid-cols-2 gap-2">
                <MiniStat label="Total owed" value={formatMoney(String(receivable), org.currency)} tone="warn" />
                <MiniStat label="Customers in debt" value={debtors.toLocaleString()} />
              </div>
            </>
          )}
        </DeckCard>

        <DeckCard index="02 / Snapshot" title="Directory pulse" subtitle="Customer growth">
          <div className="grid grid-cols-2 gap-2">
            <MiniStat label="Total" value={customerCount.toLocaleString()} />
            <MiniStat label="This month" value={newThisMonth.toLocaleString()} tone="good" />
            <MiniStat label="Last 14 days" value={signups14.toLocaleString()} />
            <MiniStat label="In debt" value={debtors.toLocaleString()} tone={debtors > 0 ? "warn" : "default"} />
          </div>
        </DeckCard>
      </div>

      {/* ── Directory ─────────────────────────────────────── */}
      <DeckCard
        index="03 / Directory"
        title="Customer directory"
        subtitle={`${customerCount.toLocaleString()} customer${customerCount === 1 ? "" : "s"}`}
        bodyClassName="p-0"
      >
        <CustomersManager
          canWrite={canWrite}
          customers={customers.map((c) => ({
            id: c.id, name: c.name, contact: [c.phone, c.email].filter(Boolean).join(" · "),
            creditLimit: money(c.creditLimit), owed: owed(c.id) && owed(c.id)!.gt(0) ? money(owed(c.id)!) : "0",
          }))}
        />
      </DeckCard>
    </div>
  );
}
