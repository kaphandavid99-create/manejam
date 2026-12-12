"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRun } from "@/components/use-run";
import { cancelPurchase, createPurchase, createSupplier, deleteSupplier, payPurchase, receivePurchase } from "@/app/(dashboard)/business/purchases/actions";

type Opt = { id: string; name: string };
type PO = { id: string; number: string; supplier: string; status: string; date: string; total: string; paid: string; owed: boolean; items: number };

export function PurchasesManager({
  purchases, suppliers, warehouses, products, canWrite, canSuppliers,
}: {
  purchases: PO[]; suppliers: Opt[]; warehouses: Opt[]; products: Opt[]; canWrite: boolean; canSuppliers: boolean;
}) {
  const { pending, run } = useRun();
  const [sup, setSup] = useState({ name: "", email: "", phone: "" });
  const [po, setPo] = useState({ supplierId: "", warehouseId: warehouses[0]?.id ?? "", productId: "", quantity: "1", unitCost: "0" });
  const [lines, setLines] = useState<{ productId: string; quantity: number; unitCost: number }[]>([]);
  const nameOf = (id: string) => products.find((p) => p.id === id)?.name ?? id;

  function addLine() {
    if (!po.productId) return;
    setLines((l) => [...l, { productId: po.productId, quantity: Math.floor(Number(po.quantity)) || 1, unitCost: Number(po.unitCost) || 0 }]);
    setPo((p) => ({ ...p, productId: "", quantity: "1", unitCost: "0" }));
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <section>
        {purchases.length === 0 ? (
          <p className="rounded-xl border border-dashed bg-card p-10 text-center text-sm text-muted-foreground">No purchase orders yet.</p>
        ) : (
          <div className="divide-y rounded-xl border bg-card text-sm">
            {purchases.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <div><p className="font-medium">{p.number} · {p.supplier}</p><p className="text-xs text-muted-foreground">{p.date} · {p.items} items · {p.status}</p></div>
                <div className="flex flex-wrap items-center gap-2">
                  <span>{p.total}</span>
                  <span className={p.owed ? "text-destructive" : "text-muted-foreground"}>paid {p.paid}</span>
                  {canWrite && (p.status === "ORDERED" || p.status === "DRAFT") && (
                    <>
                      <Button size="sm" disabled={pending} onClick={() => run(() => receivePurchase(p.id), "Stock received")}>Receive</Button>
                      <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => cancelPurchase(p.id), "Canceled")}>Cancel</Button>
                    </>
                  )}
                  {canWrite && p.owed && p.status !== "CANCELED" && (
                    <Button size="sm" variant="outline" disabled={pending} onClick={() => {
                      const v = prompt("Payment amount");
                      if (v) run(() => payPurchase({ purchaseId: p.id, amount: v }), "Payment recorded");
                    }}>Pay</Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <aside className="space-y-4">
        {canWrite && (
          <div className="space-y-2 rounded-xl border bg-card p-4">
            <p className="text-sm font-medium">New purchase order</p>
            <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={po.supplierId} onChange={(e) => setPo({ ...po, supplierId: e.target.value })}>
              <option value="">Supplier…</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={po.warehouseId} onChange={(e) => setPo({ ...po, warehouseId: e.target.value })}>
              {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
            <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={po.productId} onChange={(e) => setPo({ ...po, productId: e.target.value })}>
              <option value="">Product…</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <Input type="number" min="1" placeholder="Qty" value={po.quantity} onChange={(e) => setPo({ ...po, quantity: e.target.value })} />
              <Input type="number" min="0" placeholder="Unit cost" value={po.unitCost} onChange={(e) => setPo({ ...po, unitCost: e.target.value })} />
            </div>
            <Button variant="outline" size="sm" onClick={addLine} disabled={!po.productId}>Add line</Button>
            {lines.map((l, i) => (
              <p key={i} className="flex justify-between text-xs">
                <span>{nameOf(l.productId)} × {l.quantity} @ {l.unitCost}</span>
                <button type="button" className="text-destructive" onClick={() => setLines(lines.filter((_, j) => j !== i))}>remove</button>
              </p>
            ))}
            <Button className="w-full" disabled={pending || !po.supplierId || lines.length === 0}
              onClick={() => run(() => createPurchase({ supplierId: po.supplierId, warehouseId: po.warehouseId, items: lines }), "Purchase order created", () => setLines([]))}>
              Create order
            </Button>
          </div>
        )}

        <div className="space-y-2 rounded-xl border bg-card p-4">
          <p className="text-sm font-medium">Suppliers</p>
          {suppliers.length === 0 && <p className="text-xs text-muted-foreground">No suppliers yet.</p>}
          {suppliers.map((s) => (
            <p key={s.id} className="flex items-center justify-between text-sm">
              {s.name}
              {canSuppliers && <button type="button" className="text-xs text-destructive" disabled={pending} onClick={() => { if (confirm(`Delete ${s.name}?`)) run(() => deleteSupplier(s.id), "Supplier deleted"); }}>delete</button>}
            </p>
          ))}
          {canSuppliers && (
            <>
              <Input placeholder="Name" value={sup.name} onChange={(e) => setSup({ ...sup, name: e.target.value })} />
              <Input placeholder="Email" value={sup.email} onChange={(e) => setSup({ ...sup, email: e.target.value })} />
              <Input placeholder="Phone" value={sup.phone} onChange={(e) => setSup({ ...sup, phone: e.target.value })} />
              <Button size="sm" disabled={pending || !sup.name} onClick={() => run(() => createSupplier(sup), "Supplier added", () => setSup({ name: "", email: "", phone: "" }))}>Add supplier</Button>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
