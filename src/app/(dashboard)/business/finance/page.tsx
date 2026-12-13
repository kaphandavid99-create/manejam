import Link from "next/link";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { todayInZone } from "@/lib/actions";
import { formatMoney } from "@/lib/utilities/format";
import { Button } from "@/components/ui/button";
import { BusinessScene } from "@/components/three-scenes";
import { DeckCard, DeckHero, HeroStat, MiniStat, QuickAction } from "@/components/dashboard/deck";
import { PaymentMethodDonut, SalesTrendChart } from "@/components/dashboard/business-charts";

export const metadata = { title: "Finance" };
const ZERO = new Prisma.Decimal(0);
const METHOD_LABEL: Record<string, string> = {
  CASH: "Cash", BANK_TRANSFER: "Bank transfer", MTN_MOMO: "MTN MoMo", QUATAPAY: "QuataPay",
  ORANGE_MONEY: "Orange Money", CARD: "Card", CREDIT: "Credit", OTHER: "Other",
};

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { organization: org, organizationId } = await requireTenant("finance:read");
  const raw = (await searchParams).month;
  const month = raw && /^\d{4}-(0[1-9]|1[0-2])$/.test(raw) ? raw : todayInZone(org.timezone).toISOString().slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const gte = new Date(Date.UTC(y, m - 1, 1));
  const lt = new Date(Date.UTC(y, m, 1));
  const valid = { in: ["COMPLETED", "PARTIALLY_REFUNDED"] as ("COMPLETED" | "PARTIALLY_REFUNDED")[] };
  const saleWhere = { organizationId, status: valid, createdAt: { gte, lt } };

  const [revenue, items, expenses, payroll, purchases, cashIn, receivable, payable, paymentsByMethod, monthSales] = await Promise.all([
    db.sale.aggregate({ where: saleWhere, _sum: { total: true } }),
    db.saleItem.findMany({ where: { sale: saleWhere }, select: { quantity: true, returnedQty: true, unitCost: true } }),
    db.expense.aggregate({ where: { organizationId, deletedAt: null, incurredAt: { gte, lt } }, _sum: { amount: true } }),
    db.payroll.aggregate({ where: { organizationId, status: "PAID", paidAt: { gte, lt } }, _sum: { net: true } }),
    db.purchase.aggregate({ where: { organizationId, status: "RECEIVED", receivedAt: { gte, lt } }, _sum: { total: true } }),
    db.salePayment.aggregate({ where: { organizationId, createdAt: { gte, lt } }, _sum: { amount: true } }),
    db.sale.findMany({ where: { organizationId, status: valid }, select: { total: true, amountPaid: true } }),
    db.purchase.findMany({ where: { organizationId, status: "RECEIVED" }, select: { total: true, amountPaid: true } }),
    db.salePayment.groupBy({ by: ["method"], where: { organizationId, createdAt: { gte, lt } }, _sum: { amount: true } }),
    db.sale.findMany({ where: saleWhere, select: { total: true, createdAt: true } }),
  ]);

  const rev = revenue._sum.total ?? ZERO;
  const cogs = items.reduce((s, i) => s.plus(i.unitCost.times(i.quantity - i.returnedQty)), ZERO);
  const exp = expenses._sum.amount ?? ZERO;
  const pay = payroll._sum.net ?? ZERO;
  const gross = rev.minus(cogs);
  const net = gross.minus(exp).minus(pay);
  const owedToUs = receivable.reduce((s, r) => s.plus(r.total.minus(r.amountPaid)), ZERO);
  const weOwe = payable.reduce((s, r) => s.plus(r.total.minus(r.amountPaid)), ZERO);
  const f = (v: Prisma.Decimal | number) => formatMoney(v.toString(), org.currency);
  const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
  const margin = rev.gt(0) ? Math.round((Number(net.toString()) / Number(rev.toString())) * 100) : 0;

  const rows: [string, Prisma.Decimal, boolean?][] = [
    ["Revenue", rev], ["Cost of goods sold", cogs.negated()], ["Gross profit", gross, true],
    ["Expenses", exp.negated()], ["Payroll paid", pay.negated()], ["Net profit", net, true],
  ];

  // Daily revenue trend for the month
  const dayCount = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const dailyMap = new Map<number, number>();
  for (const s of monthSales) {
    const day = s.createdAt.getUTCDate();
    dailyMap.set(day, (dailyMap.get(day) ?? 0) + Number(s.total.toString()));
  }
  const trend = Array.from({ length: dayCount }, (_, i) => ({ label: String(i + 1), value: dailyMap.get(i + 1) ?? 0 }));

  const methodTotal = paymentsByMethod.reduce((s, p) => s + Number(p._sum.amount?.toString() ?? 0), 0);
  const donut = paymentsByMethod
    .map((p) => {
      const amount = Number(p._sum.amount?.toString() ?? 0);
      return { method: p.method, label: METHOD_LABEL[p.method] ?? p.method.replaceAll("_", " "), amount, pct: methodTotal > 0 ? Math.round((amount / methodTotal) * 100) : 0 };
    })
    .filter((d) => d.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="Business command deck"
        title={
          <>
            Finance
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
          </>
        }
        subtitle={`Profit &amp; loss for ${month} · UTC month boundaries`}
        actions={
          <>
            <Button size="sm" variant="outline" className="gap-1.5" render={<Link href={`/business/finance?month=${prev}`} />}>
              ← {prev}
            </Button>
            <Button size="sm" variant="outline" className="gap-1.5" render={<Link href={`/business/finance?month=${next}`} />}>
              {next} →
            </Button>
          </>
        }
        stats={
          <>
            <HeroStat label={`Revenue · ${month}`} value={f(rev)} hint={`${monthSales.length.toLocaleString()} sales`} />
            <HeroStat label="Net profit" value={f(net)} hint={`${margin}% margin`} />
            <HeroStat label="Cash collected" value={f(cashIn._sum.amount ?? ZERO)} hint="All payment methods" />
            <HeroStat label="Owed by customers" value={f(owedToUs)} hint="All-time receivables" />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          <QuickAction href="/business/sales">Sales</QuickAction>
          <QuickAction href="/business/expenses">Expenses</QuickAction>
          <QuickAction href="/business/purchases">Purchases</QuickAction>
          <QuickAction href="/business/pos">Point of sale</QuickAction>
        </div>
      </DeckHero>

      <BusinessScene className="h-28 w-full overflow-hidden rounded-2xl border bg-gradient-to-r from-accent/60 via-transparent to-transparent sm:h-32" />

      {/* ── Bento analytics ───────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-3">
        <DeckCard index="01 / Momentum" title="Revenue trend" subtitle={`Daily sales · ${month}`} className="lg:col-span-2">
          <SalesTrendChart data={trend} />
          <div className="mt-3 grid grid-cols-3 gap-2">
            <MiniStat label="Best day" value={f(Math.max(...trend.map((t) => t.value)))} tone="good" />
            <MiniStat label="Sales count" value={monthSales.length.toLocaleString()} />
            <MiniStat label="Daily average" value={f(dayCount ? Number(rev.toString()) / dayCount : 0)} />
          </div>
        </DeckCard>

        <DeckCard index="02 / Mix" title="Payments by method" subtitle={`Collected · ${month}`}>
          {donut.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No payments collected this month.</p>
          ) : (
            <PaymentMethodDonut data={donut} />
          )}
        </DeckCard>

        <DeckCard index="03 / P&amp;L" title="Profit &amp; loss" subtitle={month}>
          <div className="divide-y text-sm">
            {rows.map(([label, v, bold]) => (
              <div key={label} className={`flex justify-between py-2 ${bold ? "font-semibold" : ""}`}>
                <span>{label}</span><span className={v.lt(0) ? "text-destructive" : ""}>{f(v)}</span>
              </div>
            ))}
          </div>
        </DeckCard>

        <DeckCard index="04 / Position" title="Cash position" subtitle="Month vs all-time">
          <div className="grid grid-cols-2 gap-2">
            <MiniStat label="Cash collected" value={f(cashIn._sum.amount ?? ZERO)} />
            <MiniStat label="Purchases received" value={f(purchases._sum.total ?? ZERO)} />
            <MiniStat label="Owed to us" value={f(owedToUs)} tone="good" />
            <MiniStat label="We owe suppliers" value={f(weOwe)} tone={weOwe.gt(0) ? "warn" : "default"} />
          </div>
        </DeckCard>
      </div>

      <p className="text-xs text-muted-foreground">Voided sales are excluded. COGS uses each item&apos;s cost at the time of sale. Dates use UTC month boundaries.</p>
    </div>
  );
}
