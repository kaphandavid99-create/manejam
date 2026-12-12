"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRun } from "@/components/use-run";
import { adjustStock, createWarehouse, deleteProduct, saveProduct, transferStock } from "@/app/(dashboard)/business/products/actions";

const blank = { name: "", sku: "", barcode: "", categoryName: "", purchasePrice: "0", sellingPrice: "0", minStock: "0", trackStock: true };

export type ProductRow = {
  id: string; name: string; sku: string; barcode: string; category: string; purchasePrice: string; sellingPrice: string; minStock: number; trackStock: boolean; stock: number;
};

export function ProductForm({ editing, onDone }: { editing: ProductRow | null; onDone: () => void }) {
  const { pending, run } = useRun();
  const [f, setF] = useState(
    editing
      ? { name: editing.name, sku: editing.sku, barcode: editing.barcode, categoryName: editing.category, purchasePrice: editing.purchasePrice, sellingPrice: editing.sellingPrice, minStock: String(editing.minStock), trackStock: editing.trackStock }
      : blank,
  );
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="space-y-2 rounded-xl border bg-card p-4">
      <p className="text-sm font-medium">{editing ? "Edit product" : "New product"}</p>
      <Input placeholder="Name" value={f.name} onChange={set("name")} />
      <div className="grid grid-cols-2 gap-2">
        <Input placeholder="SKU" value={f.sku} onChange={set("sku")} />
        <Input placeholder="Barcode" value={f.barcode} onChange={set("barcode")} />
      </div>
      <Input placeholder="Category" value={f.categoryName} onChange={set("categoryName")} />
      <div className="grid grid-cols-3 gap-2">
        <div><label className="text-xs text-muted-foreground">Cost</label><Input type="number" min="0" step="0.01" value={f.purchasePrice} onChange={set("purchasePrice")} /></div>
        <div><label className="text-xs text-muted-foreground">Price</label><Input type="number" min="0" step="0.01" value={f.sellingPrice} onChange={set("sellingPrice")} /></div>
        <div><label className="text-xs text-muted-foreground">Min stock</label><Input type="number" min="0" value={f.minStock} onChange={set("minStock")} /></div>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.trackStock} onChange={(e) => setF({ ...f, trackStock: e.target.checked })} /> Track stock</label>
      <div className="flex gap-2">
        <Button disabled={pending || !f.name || !f.sku} onClick={() => run(() => saveProduct(editing?.id ?? null, f), "Product saved", () => { if (!editing) setF(blank); onDone(); })}>{pending ? "Saving…" : "Save"}</Button>
        {editing && <Button variant="ghost" onClick={onDone}>Cancel</Button>}
      </div>
    </div>
  );
}

export function ProductsManager({ products, warehouses, canWrite, canStock }: {
  products: ProductRow[]; warehouses: { id: string; name: string; isDefault: boolean }[]; canWrite: boolean; canStock: boolean;
}) {
  const { pending, run } = useRun();
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [adj, setAdj] = useState<{ productId: string; warehouseId: string; delta: string; note: string } | null>(null);
  const [trf, setTrf] = useState<{ productId: string; fromWarehouseId: string; toWarehouseId: string; quantity: string; note: string } | null>(null);
  const [wh, setWh] = useState({ name: "", location: "" });
  const defaultWh = warehouses.find((w) => w.isDefault)?.id ?? warehouses[0]?.id ?? "";

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_21rem]">
      <section className="space-y-3">
        {products.length === 0 ? (
          <p className="rounded-xl border border-dashed bg-card p-10 text-center text-sm text-muted-foreground">No products found.</p>
        ) : (
          <div className="divide-y rounded-xl border bg-card text-sm">
            {products.map((p) => (
              <div key={p.id} className="space-y-2 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">{p.name} <span className="font-mono text-xs text-muted-foreground">{p.sku}</span></p>
                    <p className="text-xs text-muted-foreground">{p.category || "Uncategorized"} · cost {p.purchasePrice} · price {p.sellingPrice}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {p.trackStock && <span className={`rounded px-2 py-0.5 text-xs ${p.stock <= p.minStock ? "bg-destructive/10 text-destructive" : "bg-muted"}`}>{p.stock} in stock</span>}
                    {canStock && p.trackStock && warehouses.length > 0 && <Button size="sm" variant="outline" onClick={() => setAdj({ productId: p.id, warehouseId: warehouses.find((w) => w.isDefault)?.id ?? warehouses[0].id, delta: "", note: "" })}>Adjust</Button>}
                    {canStock && p.trackStock && warehouses.length > 1 && <Button size="sm" variant="outline" onClick={() => setTrf({ productId: p.id, fromWarehouseId: defaultWh, toWarehouseId: warehouses.find((w) => w.id !== defaultWh)?.id ?? "", quantity: "", note: "" })}>Transfer</Button>}
                    {canWrite && <Button size="sm" variant="ghost" onClick={() => setEditing(p)}>Edit</Button>}
                    {canWrite && <Button size="sm" variant="ghost" disabled={pending} onClick={() => { if (confirm(`Delete ${p.name}?`)) run(() => deleteProduct(p.id), "Product deleted"); }}>Delete</Button>}
                  </div>
                </div>
                {adj?.productId === p.id && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select className="h-8 rounded-lg border bg-transparent px-2 text-xs" value={adj.warehouseId} onChange={(e) => setAdj({ ...adj, warehouseId: e.target.value })}>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
                    <Input type="number" placeholder="+10 or -3" className="w-28" value={adj.delta} onChange={(e) => setAdj({ ...adj, delta: e.target.value })} />
                    <Input placeholder="Reason" className="w-40" value={adj.note} onChange={(e) => setAdj({ ...adj, note: e.target.value })} />
                    <Button size="sm" disabled={pending || !adj.delta} onClick={() => run(() => adjustStock(adj), "Stock updated", () => setAdj(null))}>Apply</Button>
                    <Button size="sm" variant="ghost" onClick={() => setAdj(null)}>Cancel</Button>
                  </div>
                )}
                {trf?.productId === p.id && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select className="h-8 rounded-lg border bg-transparent px-2 text-xs" value={trf.fromWarehouseId} onChange={(e) => setTrf({ ...trf, fromWarehouseId: e.target.value })}>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
                    <span className="text-xs text-muted-foreground">→</span>
                    <select className="h-8 rounded-lg border bg-transparent px-2 text-xs" value={trf.toWarehouseId} onChange={(e) => setTrf({ ...trf, toWarehouseId: e.target.value })}>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
                    <Input type="number" min="1" placeholder="Qty" className="w-20" value={trf.quantity} onChange={(e) => setTrf({ ...trf, quantity: e.target.value })} />
                    <Input placeholder="Note" className="w-40" value={trf.note} onChange={(e) => setTrf({ ...trf, note: e.target.value })} />
                    <Button size="sm" disabled={pending || !trf.quantity || !trf.toWarehouseId || trf.fromWarehouseId === trf.toWarehouseId} onClick={() => run(() => transferStock(trf), "Stock transferred", () => setTrf(null))}>Send</Button>
                    <Button size="sm" variant="ghost" onClick={() => setTrf(null)}>Cancel</Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
      <aside className="space-y-4">
        {canWrite && <ProductForm key={editing?.id ?? "new"} editing={editing} onDone={() => setEditing(null)} />}
        {canStock && (
          <div className="space-y-2 rounded-xl border bg-card p-4 text-sm">
            <p className="font-medium">Warehouses</p>
            {warehouses.length === 0 ? <p className="text-muted-foreground">None yet — add one to track stock.</p> : (
              <ul>{warehouses.map((w) => <li key={w.id}>{w.name}{w.isDefault && <span className="ml-2 text-xs text-muted-foreground">default</span>}</li>)}</ul>
            )}
            <div className="flex gap-2">
              <Input placeholder="Name" value={wh.name} onChange={(e) => setWh({ ...wh, name: e.target.value })} />
              <Button disabled={pending || !wh.name} onClick={() => run(() => createWarehouse(wh), "Warehouse added", () => setWh({ name: "", location: "" }))}>Add</Button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
