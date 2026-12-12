import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { roleHasPermission } from "@/lib/permissions";
import { formatDate, formatMoney } from "@/lib/utilities/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { VoidSaleButton } from "@/components/business/void-sale-button";
import { ReturnSaleForm } from "@/components/business/return-sale-form";
import { DeckCard, DeckHero, HeroStat, QuickAction } from "@/components/dashboard/deck";

export const metadata = { title: "Sale" };

const SALE_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  COMPLETED: "default",
  PARTIALLY_REFUNDED: "secondary",
  REFUNDED: "outline",
  VOIDED: "destructive",
};

export default async function SaleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { organization: org, organizationId, role } = await requireTenant("sales:read");
  const { id } = await params;
  const sale = await db.sale.findFirst({
    where: { id, organizationId },
    include: {
      customer: { select: { name: true } },
      warehouse: { select: { name: true } },
      items: { include: { product: { select: { name: true, trackStock: true } } }, orderBy: { id: "asc" } },
      payments: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!sale) notFound();

  const canWrite = roleHasPermission(role, "sales:write");
  const canReturn = canWrite && sale.status !== "VOIDED" && sale.items.some((i) => i.returnedQty < i.quantity);
  const f = (v: { toString(): string }) => formatMoney(v.toString(), org.currency);
  const unitsSold = sale.items.reduce((s, i) => s + i.quantity - i.returnedQty, 0);
  const balanceDue = sale.total.minus(sale.amountPaid);

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="Sale record"
        title={
          <>
            {sale.number}
            <Badge variant={SALE_VARIANT[sale.status] ?? "secondary"} className="ml-3 align-middle">
              {sale.status.replaceAll("_", " ").toLowerCase()}
            </Badge>
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
          </>
        }
        subtitle={
          <>
            {formatDate(sale.createdAt, org.timezone, org.dateFormat)}
            {" · "}{sale.customer?.name ?? "Walk-in"} · {sale.warehouse.name}
          </>
        }
        actions={
          <>
            {canWrite && sale.status !== "VOIDED" && sale.status !== "REFUNDED" && (
              <VoidSaleButton id={sale.id} number={sale.number} />
            )}
            <Button size="sm" variant="secondary" className="gap-1.5" render={<Link href="/business/sales" />}>
              ← All sales
            </Button>
          </>
        }
        stats={
          <>
            <HeroStat label="Line items" value={sale.items.length.toLocaleString()} hint={`${unitsSold} unit${unitsSold === 1 ? "" : "s"} sold`} />
            <HeroStat label="Subtotal" value={f(sale.subtotal)} />
            <HeroStat label="Total" value={f(sale.total)} hint={sale.discount.gt(0) ? `Discount ${f(sale.discount)}` : undefined} />
            <HeroStat
              label="Balance due"
              value={balanceDue.gt(0) ? f(balanceDue) : "—"}
              hint={`Paid ${f(sale.amountPaid)}`}
            />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          <QuickAction href="/business/sales">All sales</QuickAction>
          <QuickAction href="/business/pos">New sale</QuickAction>
          <QuickAction href="/business/customers">Customers</QuickAction>
        </div>
      </DeckHero>

      {/* ── Line items ────────────────────────────────────── */}
      <DeckCard index="01 / Items" title="Line items" subtitle={`${sale.items.length} item${sale.items.length === 1 ? "" : "s"}`} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead><TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Unit price</TableHead><TableHead className="text-right">Discount</TableHead>
                <TableHead className="text-right">Line total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sale.items.map((i) => (
                <TableRow key={i.id}>
                  <TableCell className="font-medium">
                    {i.product.name}
                    {i.returnedQty > 0 && <span className="ml-2 text-xs text-muted-foreground">{i.returnedQty} returned</span>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{i.quantity}</TableCell>
                  <TableCell className="text-right tabular-nums">{f(i.unitPrice)}</TableCell>
                  <TableCell className="text-right tabular-nums">{i.discount.gt(0) ? `−${f(i.discount)}` : "—"}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{f(i.unitPrice.times(i.quantity).minus(i.discount))}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="space-y-1 border-t p-4 text-sm">
          <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>{f(sale.subtotal)}</span></div>
          {sale.discount.gt(0) && <div className="flex justify-between text-muted-foreground"><span>Discount</span><span>−{f(sale.discount)}</span></div>}
          <div className="flex justify-between font-semibold"><span>Total</span><span>{f(sale.total)}</span></div>
          <div className="flex justify-between text-muted-foreground"><span>Paid</span><span>{f(sale.amountPaid)}</span></div>
          {sale.total.gt(sale.amountPaid) && <div className="flex justify-between text-destructive"><span>Balance due</span><span>{f(sale.total.minus(sale.amountPaid))}</span></div>}
        </div>
      </DeckCard>

      {/* ── Payments ──────────────────────────────────────── */}
      {sale.payments.length > 0 && (
        <DeckCard index="02 / Payments" title="Payments" subtitle={`${sale.payments.length} transaction${sale.payments.length === 1 ? "" : "s"}`} bodyClassName="p-0">
          <div className="divide-y text-sm">
            {sale.payments.map((p) => (
              <div key={p.id} className="flex justify-between p-4">
                <span className="text-muted-foreground">{formatDate(p.createdAt, org.timezone, org.dateFormat)} · {p.method.replaceAll("_", " ")}{p.reference ? ` · ${p.reference}` : ""}</span>
                <span className={p.amount.lt(0) ? "text-destructive" : "font-medium"}>{f(p.amount)}</span>
              </div>
            ))}
          </div>
        </DeckCard>
      )}

      {/* ── Returns ───────────────────────────────────────── */}
      {canReturn && (
        <DeckCard index="03 / Returns" title="Return items" subtitle="Send stock back and refund the customer">
          <ReturnSaleForm saleId={sale.id} items={sale.items.map((i) => ({ saleItemId: i.id, name: i.product.name, quantity: i.quantity, returnedQty: i.returnedQty, unitPrice: i.unitPrice.toString() }))} />
        </DeckCard>
      )}
    </div>
  );
}
