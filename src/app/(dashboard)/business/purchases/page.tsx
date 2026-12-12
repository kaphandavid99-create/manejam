import Link from "next/link";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { roleHasPermission } from "@/lib/permissions";
import { formatDate, formatMoney } from "@/lib/utilities/format";
import { Button } from "@/components/ui/button";
import { ensureDefaultWarehouse } from "@/lib/services/inventory";
import { BusinessScene } from "@/components/three-scenes";
import { DeckCard, DeckHero, HeroStat, MiniStat, QuickAction } from "@/components/dashboard/deck";
import { DailyBars, RankedBars } from "@/components/dashboard/business-charts";
import { PurchasesManager } from "@/components/business/purchases-manager";

export const metadata = { title: "Purchases" };

export default async function PurchasesPage() {
  const { organization: org, organizationId, role } = await requireTenant("purchases:read");
  const canWrite = roleHasPermission(role, "purchases:write");
  let warehouses = await db.warehouse.findMany({ where: { organizationId }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  if (warehouses.length === 0) {
    await db.$transaction((tx) => ensureDefaultWarehouse(tx, organizationId));
    warehouses = await db.warehouse.findMany({ where: { organizationId }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  }

  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const [purchases, suppliers, products, purchaseCount, supplierCount, receivedMonth, receivedAll] = await Promise.all([
    db.purchase.findMany({ where: { organizationId }, orderBy: { createdAt: "desc" }, take: 100, include: { supplier: { select: { name: true } }, _count: { select: { items: true } } } }),
    db.supplier.findMany({ where: { organizationId, deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.product.findMany({ where: { organizationId, deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true }, take: 1000 }),
    db.purchase.count({ where: { organizationId } }),
    db.supplier.count({ where: { organizationId, deletedAt: null } }),
    db.purchase.findMany({ where: { organizationId, status: "RECEIVED", receivedAt: { gte: monthStart } }, select: { total: true, receivedAt: true, supplier: { select: { name: true } } } }),
    db.purchase.findMany({ where: { organizationId, status: "RECEIVED" }, select: { total: true, amountPaid: true } }),
  ]);
  const money = (v: { toString(): string }) => formatMoney(v.toString(), org.currency);
  const f = money;

  const monthTotal = receivedMonth.reduce((s, p) => s + Number(p.total.toString()), 0);
  const weOwe = receivedAll.reduce((s, p) => s + Math.max(0, Number(p.total.toString()) - Number(p.amountPaid.toString())), 0);
  const receivedCount = receivedAll.length;

  // Daily received value this month + top suppliers
  const dailyMap = new Map<number, number>();
  const supMap = new Map<string, number>();
  for (const p of receivedMonth) {
    const day = (p.receivedAt ?? new Date(0)).getUTCDate();
    const amt = Number(p.total.toString());
    dailyMap.set(day, (dailyMap.get(day) ?? 0) + amt);
    const name = p.supplier.name;
    supMap.set(name, (supMap.get(name) ?? 0) + amt);
  }
  const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 0).getUTCDate();
  const daily = Array.from({ length: daysInMonth }, (_, i) => ({ label: String(i + 1), value: dailyMap.get(i + 1) ?? 0 }));
  const topSuppliers = [...supMap.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, 5);

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="Business command deck"
        title={
          <>
            Purchases
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
          </>
        }
        subtitle="Supplier orders, receipts and amounts owed."
        actions={
          <>
            {roleHasPermission(role, "suppliers:manage") && (
              <Button size="sm" variant="secondary" className="gap-1.5" render={<Link href="/business/products" />}>
                Manage catalog
              </Button>
            )}
            {canWrite && (
              <Button size="sm" className="gap-1.5" render={<Link href="/business/finance" />}>
                Finance overview
              </Button>
            )}
          </>
        }
        stats={
          <>
            <HeroStat label="Purchase orders" value={purchaseCount.toLocaleString()} hint={`${receivedCount.toLocaleString()} received all-time`} />
            <HeroStat label="Received this month" value={f(monthTotal)} hint="By receipt date" />
            <HeroStat label="Owed to suppliers" value={f(weOwe)} hint="Unpaid received orders" />
            <HeroStat label="Suppliers" value={supplierCount.toLocaleString()} hint={`${products.length.toLocaleString()} products on file`} />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          <QuickAction href="/business/products">Products</QuickAction>
          <QuickAction href="/business/finance">Finance</QuickAction>
          <QuickAction href="/business/expenses">Expenses</QuickAction>
          <QuickAction href="/business/pos">Point of sale</QuickAction>
        </div>
      </DeckHero>

      <BusinessScene className="h-28 w-full overflow-hidden rounded-2xl border bg-gradient-to-r from-accent/60 via-transparent to-transparent sm:h-32" />

      {/* ── Bento analytics ───────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-3">
        <DeckCard index="01 / Inflow" title="Receipts this month" subtitle="Daily received value" className="lg:col-span-2">
          <DailyBars data={daily} />
          <div className="mt-3 grid grid-cols-3 gap-2">
            <MiniStat label="Month total" value={f(monthTotal)} />
            <MiniStat label="Receipts" value={receivedMonth.length.toLocaleString()} />
            <MiniStat label="Owed" value={f(weOwe)} tone={weOwe > 0 ? "warn" : "default"} />
          </div>
        </DeckCard>

        <DeckCard index="02 / Vendors" title="Top suppliers" subtitle="Received value this month">
          {topSuppliers.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No receipts this month.</p>
          ) : (
            <RankedBars data={topSuppliers} />
          )}
        </DeckCard>
      </div>

      {/* ── Orders ────────────────────────────────────────── */}
      <DeckCard
        index="03 / Orders"
        title="Purchase orders"
        subtitle="Latest 100 orders"
        bodyClassName="p-0"
      >
        <PurchasesManager
          canWrite={canWrite}
          canSuppliers={roleHasPermission(role, "suppliers:manage")}
          suppliers={suppliers} warehouses={warehouses} products={products}
          purchases={purchases.map((p) => ({
            id: p.id, number: p.number, supplier: p.supplier.name, status: p.status, date: formatDate(p.createdAt, org.timezone, org.dateFormat),
            total: money(p.total), paid: money(p.amountPaid), owed: p.total.gt(p.amountPaid), items: p._count.items,
          }))}
        />
      </DeckCard>
    </div>
  );
}
