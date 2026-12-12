import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { roleHasPermission } from "@/lib/permissions";
import { BusinessScene } from "@/components/three-scenes";
import { DeckCard, DeckHero, HeroStat, QuickAction } from "@/components/dashboard/deck";
import { StocktakeForm } from "@/components/business/stocktake-form";

export const metadata = { title: "Stocktake" };

export default async function StocktakePage({ searchParams }: { searchParams: Promise<{ w?: string }> }) {
  const { organization: org, organizationId, role } = await requireTenant("products:read");
  const sp = await searchParams;

  const [warehouses, products, stocks] = await Promise.all([
    db.warehouse.findMany({ where: { organizationId }, orderBy: [{ isDefault: "desc" }, { name: "asc" }], select: { id: true, name: true, isDefault: true } }),
    db.product.findMany({ where: { organizationId, deletedAt: null, trackStock: true }, orderBy: { name: "asc" }, take: 300, select: { id: true, name: true, sku: true } }),
    db.stock.findMany({ where: { organizationId }, select: { productId: true, warehouseId: true, quantity: true } }),
  ]);

  const wh = warehouses.find((w) => w.id === sp.w) ?? warehouses.find((w) => w.isDefault) ?? warehouses[0];
  const qty = new Map(stocks.filter((s) => s.warehouseId === wh?.id).map((s) => [s.productId, s.quantity]));
  const canCount = roleHasPermission(role, "inventory:write");
  const counted = products.filter((p) => (qty.get(p.id) ?? 0) !== 0).length;

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="Business command deck"
        title={
          <>
            Stocktake
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
          </>
        }
        subtitle="Count physical stock per warehouse and reconcile differences."
        stats={
          <>
            <HeroStat label="Warehouses" value={warehouses.length.toLocaleString()} hint={wh ? `Counting ${wh.name}` : undefined} />
            <HeroStat label="Tracked products" value={products.length.toLocaleString()} hint="Stock-tracked items" />
            <HeroStat label="With stock" value={counted.toLocaleString()} hint={`In ${wh?.name ?? "selected warehouse"}`} />
            <HeroStat label="Stock lines" value={qty.size.toLocaleString()} hint="Recorded balances" />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          <QuickAction href="/business/products">Products</QuickAction>
          <QuickAction href="/business/purchases">Purchases</QuickAction>
          <QuickAction href="/business/pos">Point of sale</QuickAction>
        </div>
      </DeckHero>

      <BusinessScene className="h-28 w-full overflow-hidden rounded-2xl border bg-gradient-to-r from-accent/60 via-transparent to-transparent sm:h-32" />

      {/* ── Count sheet ───────────────────────────────────── */}
      <DeckCard
        index="01 / Count"
        title="Physical count"
        subtitle={wh ? `Reconcile ${wh.name} against recorded stock` : "No warehouse selected"}
        bodyClassName="p-0"
      >
        {!wh ? (
          <p className="p-10 text-center text-sm text-muted-foreground">No warehouses yet — add one on the Products page first.</p>
        ) : (
          <StocktakeForm
            warehouses={warehouses}
            warehouseId={wh.id}
            canCount={canCount}
            products={products.map((p) => ({ id: p.id, name: p.name, sku: p.sku, current: qty.get(p.id) ?? 0 }))}
          />
        )}
      </DeckCard>
    </div>
  );
}
