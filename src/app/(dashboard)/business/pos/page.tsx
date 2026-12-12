import Link from "next/link";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { todayInZone } from "@/lib/actions";
import { daysAgo, formatMoney, startOfCurrentMonth } from "@/lib/utilities/format";
import { Button } from "@/components/ui/button";
import { PosTerminal } from "@/components/business/pos-terminal";
import { ensureDefaultWarehouse } from "@/lib/services/inventory";
import { BusinessScene } from "@/components/three-scenes";
import { DeckCard, DeckHero, HeroStat, QuickAction } from "@/components/dashboard/deck";

export const metadata = { title: "Point of sale" };

const VALID_SALES = { in: ["COMPLETED", "PARTIALLY_REFUNDED"] as ("COMPLETED" | "PARTIALLY_REFUNDED")[] };

export default async function PosPage() {
  const { organization: org, organizationId } = await requireTenant("pos:use");
  let warehouses = await db.warehouse.findMany({ where: { organizationId }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  if (warehouses.length === 0) {
    await db.$transaction((tx) => ensureDefaultWarehouse(tx, organizationId));
    warehouses = await db.warehouse.findMany({ where: { organizationId }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  }

  const todayStr = todayInZone(org.timezone).toISOString().slice(0, 10);
  const dayStart = new Date(`${todayStr}T00:00:00.000Z`);
  const dayEnd = new Date(dayStart.getTime() + 86_400_000);
  const monthStart = startOfCurrentMonth();
  const days14 = daysAgo(13);

  const [products, stock, customers, todayAgg, monthAgg, recentSales] = await Promise.all([
    db.product.findMany({ where: { organizationId, deletedAt: null, isActive: true }, orderBy: { name: "asc" }, take: 1000 }),
    db.stock.groupBy({ by: ["productId"], where: { organizationId }, _sum: { quantity: true } }),
    db.customer.findMany({ where: { organizationId, deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true }, take: 500 }),
    db.sale.aggregate({
      where: { organizationId, status: VALID_SALES, createdAt: { gte: dayStart, lt: dayEnd } },
      _sum: { total: true }, _count: true,
    }),
    db.sale.aggregate({
      where: { organizationId, status: VALID_SALES, createdAt: { gte: monthStart } },
      _sum: { total: true }, _count: true,
    }),
    db.sale.findMany({
      where: { organizationId, status: VALID_SALES, createdAt: { gte: days14 } },
      select: { total: true, createdAt: true },
    }),
  ]);
  const qty = new Map(stock.map((s) => [s.productId, s._sum.quantity ?? 0]));

  const sparkMap = new Map<string, number>();
  for (const s of recentSales) {
    const k = s.createdAt.toISOString().slice(0, 10);
    sparkMap.set(k, (sparkMap.get(k) ?? 0) + Number(s.total.toString()));
  }
  const spark: number[] = [];
  for (let i = 13; i >= 0; i--) {
    const k = daysAgo(i).toISOString().slice(0, 10);
    spark.push(sparkMap.get(k) ?? 0);
  }

  const lowStock = products.filter((p) => p.trackStock && p.minStock > 0 && (qty.get(p.id) ?? 0) <= p.minStock).length;
  const f = (v: { toString(): string }) => formatMoney(v.toString(), org.currency);

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="Business command deck"
        title={
          <>
            Point of sale
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
          </>
        }
        subtitle="Ring up sales, take payment and keep the till moving."
        actions={
          <Button size="sm" variant="secondary" className="gap-1.5" render={<Link href="/business/sales" />}>
            Sales history
          </Button>
        }
        stats={
          <>
            <HeroStat
              label="Today"
              value={f(todayAgg._sum.total ?? 0)}
              hint={`${todayAgg._count.toLocaleString()} sale${todayAgg._count === 1 ? "" : "s"}`}
            />
            <HeroStat
              label="This month"
              value={f(monthAgg._sum.total ?? 0)}
              hint={`${monthAgg._count.toLocaleString()} sales`}
              spark={spark}
            />
            <HeroStat
              label="Catalog"
              value={products.length.toLocaleString()}
              hint={lowStock > 0 ? `${lowStock} low on stock` : "All stocked"}
            />
            <HeroStat label="Customers" value={customers.length.toLocaleString()} hint="On file" />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          <QuickAction href="/business/sales">Sales</QuickAction>
          <QuickAction href="/business/products">Products</QuickAction>
          <QuickAction href="/business/customers">Customers</QuickAction>
          <QuickAction href="/business/finance">Finance</QuickAction>
        </div>
      </DeckHero>

      <BusinessScene className="h-28 w-full overflow-hidden rounded-2xl border bg-gradient-to-r from-accent/60 via-transparent to-transparent sm:h-32" />

      {/* ── Terminal ──────────────────────────────────────── */}
      <DeckCard index="01 / Terminal" title="Sales terminal" subtitle="Search products, build the cart and check out" bodyClassName="p-4">
        <PosTerminal
          currency={org.currency}
          warehouses={warehouses}
          customers={customers}
          products={products.map((p) => ({
            id: p.id, name: p.name, sku: p.sku ?? "", barcode: p.barcode ?? "",
            price: Number(p.sellingPrice), stock: p.trackStock ? qty.get(p.id) ?? 0 : null,
          }))}
        />
      </DeckCard>
    </div>
  );
}
