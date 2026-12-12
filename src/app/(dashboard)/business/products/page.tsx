import Link from "next/link";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { roleHasPermission } from "@/lib/permissions";
import { formatMoney } from "@/lib/utilities/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BusinessScene } from "@/components/three-scenes";
import { DeckCard, DeckHero, HeroStat, MiniStat, QuickAction } from "@/components/dashboard/deck";
import { RankedBars } from "@/components/dashboard/business-charts";
import { ProductsManager } from "@/components/business/products-manager";
import { checkLowStock } from "@/lib/services/notifications";

export const metadata = { title: "Products" };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; low?: string }> }) {
  const { organization: org, organizationId, role } = await requireTenant("products:read");
  const sp = await searchParams;
  const q = sp.q?.trim().slice(0, 100) ?? "";
  const canWrite = roleHasPermission(role, "products:write");
  const canStock = roleHasPermission(role, "inventory:write");

  const [products, stocks, warehouses, productCount, allProducts] = await Promise.all([
    db.product.findMany({
      where: {
        organizationId, deletedAt: null,
        ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { sku: { contains: q, mode: "insensitive" } }, { barcode: { contains: q } }] } : {}),
      },
      orderBy: { name: "asc" }, take: 200, include: { category: { select: { name: true } } },
    }),
    db.stock.groupBy({ by: ["productId"], where: { organizationId }, _sum: { quantity: true } }),
    db.warehouse.findMany({ where: { organizationId }, orderBy: [{ isDefault: "desc" }, { name: "asc" }], select: { id: true, name: true, isDefault: true } }),
    db.product.count({ where: { organizationId, deletedAt: null } }),
    db.product.findMany({
      where: { organizationId, deletedAt: null },
      select: { id: true, trackStock: true, minStock: true, purchasePrice: true, sellingPrice: true },
    }),
  ]);
  const qty = new Map(stocks.map((s) => [s.productId, s._sum.quantity ?? 0]));
  let rows = products.map((p) => ({
    id: p.id, name: p.name, sku: p.sku, barcode: p.barcode ?? "", category: p.category?.name ?? "",
    purchasePrice: p.purchasePrice.toString(), sellingPrice: p.sellingPrice.toString(), minStock: p.minStock, trackStock: p.trackStock, stock: qty.get(p.id) ?? 0,
  }));
  if (sp.low) rows = rows.filter((r) => r.trackStock && r.stock <= r.minStock);
  const lowIds = rows.filter((r) => r.trackStock && r.minStock > 0 && r.stock <= r.minStock).map((r) => r.id);
  if (lowIds.length > 0) await checkLowStock(organizationId, lowIds);

  // Catalog-wide stats (unfiltered)
  const lowStockCount = allProducts.filter((p) => p.trackStock && p.minStock > 0 && (qty.get(p.id) ?? 0) <= p.minStock).length;
  const outOfStock = allProducts.filter((p) => p.trackStock && (qty.get(p.id) ?? 0) <= 0).length;
  const inventoryValue = allProducts.reduce((s, p) => s + (p.trackStock ? (qty.get(p.id) ?? 0) * Number(p.purchasePrice.toString()) : 0), 0);
  const retailValue = allProducts.reduce((s, p) => s + (p.trackStock ? (qty.get(p.id) ?? 0) * Number(p.sellingPrice.toString()) : 0), 0);
  const catCount = new Set(products.map((p) => p.category?.name).filter(Boolean)).size;
  const topCategories = [...products.reduce((m, p) => {
    const c = p.category?.name ?? "Uncategorized";
    m.set(c, (m.get(c) ?? 0) + 1);
    return m;
  }, new Map<string, number>()).entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="Business command deck"
        title={
          <>
            Products
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
          </>
        }
        subtitle="Catalog, pricing, stock levels and categories."
        actions={
          <>
            {canStock && (
              <Button size="sm" variant="secondary" className="gap-1.5" render={<Link href="/business/stocktake" />}>
                Stocktake
              </Button>
            )}
            {roleHasPermission(role, "pos:use") && (
              <Button size="sm" className="gap-1.5" render={<Link href="/business/pos" />}>
                Open POS
              </Button>
            )}
          </>
        }
        stats={
          <>
            <HeroStat label="Products" value={productCount.toLocaleString()} hint={q ? `${rows.length} match “${q}”` : undefined} />
            <HeroStat
              label="Inventory value"
              value={formatMoney(String(inventoryValue), org.currency)}
              hint={`Retail ${formatMoney(String(retailValue), org.currency)}`}
            />
            <HeroStat
              label="Low stock"
              value={lowStockCount.toLocaleString()}
              hint={outOfStock > 0 ? `${outOfStock} out of stock` : "Above thresholds"}
            />
            <HeroStat label="Warehouses" value={warehouses.length.toLocaleString()} hint={`${catCount} categories shown`} />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          <QuickAction href="/business/pos">Point of sale</QuickAction>
          <QuickAction href="/business/purchases">Purchases</QuickAction>
          <QuickAction href="/business/stocktake">Stocktake</QuickAction>
          <QuickAction href="/business/sales">Sales</QuickAction>
        </div>
      </DeckHero>

      <BusinessScene className="h-28 w-full overflow-hidden rounded-2xl border bg-gradient-to-r from-accent/60 via-transparent to-transparent sm:h-32" />

      {/* ── Bento analytics ───────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-3">
        <DeckCard index="01 / Valuation" title="Stock valuation" subtitle="Qty on hand × cost / price">
          <div className="grid grid-cols-2 gap-2">
            <MiniStat label="At cost" value={formatMoney(String(inventoryValue), org.currency)} />
            <MiniStat label="At retail" value={formatMoney(String(retailValue), org.currency)} tone="good" />
            <MiniStat label="Margin" value={inventoryValue > 0 ? `${Math.round(((retailValue - inventoryValue) / inventoryValue) * 100)}%` : "—"} />
            <MiniStat label="Tracked items" value={allProducts.filter((p) => p.trackStock).length.toLocaleString()} />
          </div>
        </DeckCard>

        <DeckCard index="02 / Categories" title="Catalog mix" subtitle="Products per category">
          {topCategories.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No products yet.</p>
          ) : (
            <RankedBars data={topCategories} />
          )}
        </DeckCard>

        <DeckCard index="03 / Alerts" title="Stock alerts" subtitle="Threshold breaches">
          <div className="grid grid-cols-2 gap-2">
            <MiniStat label="Low stock" value={lowStockCount.toLocaleString()} tone={lowStockCount > 0 ? "warn" : "default"} />
            <MiniStat label="Out of stock" value={outOfStock.toLocaleString()} tone={outOfStock > 0 ? "warn" : "default"} />
            <MiniStat label="Untracked" value={allProducts.filter((p) => !p.trackStock).length.toLocaleString()} />
            <MiniStat label="Warehouses" value={warehouses.length.toLocaleString()} />
          </div>
          {canStock && (
            <Button variant="outline" size="sm" className="mt-4 w-full" render={<Link href="/business/stocktake" />}>
              Run a stocktake
            </Button>
          )}
        </DeckCard>
      </div>

      {/* ── Catalog ───────────────────────────────────────── */}
      <DeckCard
        index="04 / Catalog"
        title="Product catalog"
        subtitle={`${rows.length} shown of ${productCount.toLocaleString()}`}
        bodyClassName="p-0"
      >
        <form action="/business/products" className="flex flex-wrap items-center gap-2 border-b p-4">
          <Input name="q" defaultValue={q} placeholder="Search name, SKU or barcode" className="sm:max-w-xs" />
          <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" name="low" value="1" defaultChecked={Boolean(sp.low)} /> Low stock only</label>
          <Button type="submit" variant="secondary">Filter</Button>
        </form>
        <ProductsManager
          products={rows} warehouses={warehouses}
          canWrite={canWrite} canStock={canStock}
        />
      </DeckCard>
    </div>
  );
}
