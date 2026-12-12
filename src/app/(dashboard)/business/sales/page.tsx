import Link from "next/link";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { roleHasPermission } from "@/lib/permissions";
import { daysAgo, formatDate, formatMoney, startOfCurrentMonth, startOfToday } from "@/lib/utilities/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { VoidSaleButton } from "@/components/business/void-sale-button";
import { BusinessScene } from "@/components/three-scenes";
import { DeckCard, DeckHero, HeroStat, MiniStat, QuickAction } from "@/components/dashboard/deck";
import { PaymentMethodDonut, SalesTrendChart } from "@/components/dashboard/business-charts";

export const metadata = { title: "Sales" };
const PAGE = 25;
const VALID = { in: ["COMPLETED", "PARTIALLY_REFUNDED"] as ("COMPLETED" | "PARTIALLY_REFUNDED")[] };

const SALE_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  COMPLETED: "default",
  PARTIALLY_REFUNDED: "secondary",
  REFUNDED: "outline",
  VOIDED: "destructive",
};

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { organization: org, organizationId, role } = await requireTenant("sales:read");
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const where = { organizationId };
  const canVoid = roleHasPermission(role, "sales:write");
  const canPos = roleHasPermission(role, "pos:use");

  const monthStart = startOfCurrentMonth();
  const dayStart = startOfToday();
  const days14 = daysAgo(13);

  const [sales, count, monthAgg, todayAgg, recentSales, paymentsByMethod] = await Promise.all([
    db.sale.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { customer: { select: { name: true } }, _count: { select: { items: true } } } }),
    db.sale.count({ where }),
    db.sale.aggregate({ where: { organizationId, status: VALID, createdAt: { gte: monthStart } }, _sum: { total: true }, _count: true }),
    db.sale.aggregate({ where: { organizationId, status: VALID, createdAt: { gte: dayStart } }, _sum: { total: true }, _count: true }),
    db.sale.findMany({ where: { organizationId, status: VALID, createdAt: { gte: days14 } }, select: { total: true, createdAt: true } }),
    db.salePayment.groupBy({ by: ["method"], where: { organizationId, createdAt: { gte: monthStart } }, _sum: { amount: true } }),
  ]);
  const pages = Math.max(1, Math.ceil(count / PAGE));
  const f = (v: { toString(): string }) => formatMoney(v.toString(), org.currency);

  // 14-day revenue series
  const trendMap = new Map<string, number>();
  for (const s of recentSales) {
    const k = dayKey(s.createdAt);
    trendMap.set(k, (trendMap.get(k) ?? 0) + Number(s.total.toString()));
  }
  const trend: { label: string; value: number }[] = [];
  const spark: number[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = daysAgo(i);
    const v = trendMap.get(dayKey(d)) ?? 0;
    spark.push(v);
    trend.push({ label: `${d.getDate()}/${d.getMonth() + 1}`, value: v });
  }

  const methodTotal = paymentsByMethod.reduce((s, p) => s + Number(p._sum.amount?.toString() ?? 0), 0);
  const donut = paymentsByMethod
    .map((p) => {
      const amount = Number(p._sum.amount?.toString() ?? 0);
      return { method: p.method, label: p.method.replaceAll("_", " "), amount, pct: methodTotal > 0 ? Math.round((amount / methodTotal) * 100) : 0 };
    })
    .filter((d) => d.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const href = (p: number) => `/business/sales?page=${p}`;

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="Business command deck"
        title={
          <>
            Sales
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
          </>
        }
        subtitle="Every transaction across registers, POS and credit sales."
        actions={
          canPos ? (
            <Button size="sm" className="gap-1.5" render={<Link href="/business/pos" />}>
              + New sale
            </Button>
          ) : undefined
        }
        stats={
          <>
            <HeroStat label="Total sales" value={count.toLocaleString()} hint={`Page ${page} of ${pages}`} />
            <HeroStat
              label="Revenue this month"
              value={f(monthAgg._sum.total ?? 0)}
              hint={`${monthAgg._count.toLocaleString()} completed sales`}
              spark={spark}
            />
            <HeroStat label="Today" value={f(todayAgg._sum.total ?? 0)} hint={`${todayAgg._count.toLocaleString()} sales`} />
            <HeroStat
              label="Avg. sale"
              value={f(monthAgg._count > 0 ? Number(monthAgg._sum.total?.toString() ?? 0) / monthAgg._count : 0)}
              hint="This month"
            />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          <QuickAction href="/business/pos">Point of sale</QuickAction>
          <QuickAction href="/business/products">Products</QuickAction>
          <QuickAction href="/business/customers">Customers</QuickAction>
          <QuickAction href="/business/finance">Finance</QuickAction>
        </div>
      </DeckHero>

      <BusinessScene className="h-28 w-full overflow-hidden rounded-2xl border bg-gradient-to-r from-accent/60 via-transparent to-transparent sm:h-32" />

      {/* ── Bento analytics ───────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-3">
        <DeckCard index="01 / Momentum" title="Sales trend" subtitle="Last 14 days" className="lg:col-span-2">
          <SalesTrendChart data={trend} />
          <div className="mt-3 grid grid-cols-3 gap-2">
            <MiniStat label="Last 14 days" value={f(trend.reduce((n, d) => n + d.value, 0))} />
            <MiniStat label="Avg / day" value={f(trend.length ? trend.reduce((n, d) => n + d.value, 0) / trend.length : 0)} />
            <MiniStat label="This month" value={f(monthAgg._sum.total ?? 0)} tone="good" />
          </div>
        </DeckCard>

        <DeckCard index="02 / Mix" title="Payments this month" subtitle="By method">
          {donut.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No payments collected this month.</p>
          ) : (
            <PaymentMethodDonut data={donut} />
          )}
        </DeckCard>
      </div>

      {/* ── Register ──────────────────────────────────────── */}
      <DeckCard
        index="03 / Register"
        title="Sales register"
        subtitle={`${count.toLocaleString()} sale${count === 1 ? "" : "s"} · newest first`}
        action={
          canPos ? (
            <Button size="sm" render={<Link href="/business/pos" />}>+ New sale</Button>
          ) : undefined
        }
        bodyClassName="p-0"
      >
        {sales.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">
            {count === 0 ? "No sales yet. Ring up your first sale at the POS." : "No sales on this page."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sale</TableHead><TableHead>Date</TableHead><TableHead>Customer</TableHead>
                  <TableHead className="text-right">Items</TableHead><TableHead className="text-right">Total</TableHead>
                  <TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sales.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">
                      <Link href={`/business/sales/${s.id}`} className="hover:underline">{s.number}</Link>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{formatDate(s.createdAt, org.timezone, org.dateFormat)}</TableCell>
                    <TableCell className="text-sm">{s.customer?.name ?? "Walk-in"}</TableCell>
                    <TableCell className="text-right tabular-nums">{s._count.items}</TableCell>
                    <TableCell className="text-right">
                      <span className="font-semibold tabular-nums">{f(s.total)}</span>
                      {s.total.gt(s.amountPaid) && s.status !== "VOIDED" && (
                        <span className="ml-2 text-xs text-destructive">Due {f(s.total.minus(s.amountPaid))}</span>
                      )}
                    </TableCell>
                    <TableCell><Badge variant={SALE_VARIANT[s.status] ?? "secondary"}>{s.status.replaceAll("_", " ").toLowerCase()}</Badge></TableCell>
                    <TableCell className="text-right">{canVoid && s.status !== "VOIDED" && s.status !== "REFUNDED" && <VoidSaleButton id={s.id} number={s.number} />}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {pages > 1 && (
          <div className="flex items-center justify-between border-t px-5 py-3 text-sm">
            <span className="text-muted-foreground">Page {page} of {pages}</span>
            <div className="flex gap-2">
              {page > 1 && <Button variant="outline" size="sm" render={<Link href={href(page - 1)} />}>Previous</Button>}
              {page < pages && <Button variant="outline" size="sm" render={<Link href={href(page + 1)} />}>Next</Button>}
            </div>
          </div>
        )}
      </DeckCard>
    </div>
  );
}
