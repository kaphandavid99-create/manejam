"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRun } from "@/components/use-run";
import { createSale } from "@/app/(dashboard)/business/pos/actions";

type P = { id: string; name: string; sku: string; barcode: string; price: number; stock: number | null };
type Cart = Record<string, number>;

export function PosTerminal({
  products, customers, warehouses, currency,
}: {
  products: P[];
  customers: { id: string; name: string }[];
  warehouses: { id: string; name: string }[];
  currency: string;
}) {
  const { pending, run } = useRun();
  const [q, setQ] = useState("");
  const [cart, setCart] = useState<Cart>({});
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id ?? "");
  const [customerId, setCustomerId] = useState("");
  const [method, setMethod] = useState("CASH");
  const [discount, setDiscount] = useState("0");
  const [tendered, setTendered] = useState("");
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const fmt = (n: number) => new Intl.NumberFormat(undefined, { style: "currency", currency }).format(n);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (s ? products.filter((p) => `${p.name} ${p.sku} ${p.barcode}`.toLowerCase().includes(s)) : products).slice(0, 40);
  }, [products, q]);

  const add = (p: P) => setCart((c) => ({ ...c, [p.id]: (c[p.id] ?? 0) + 1 }));
  const setQty = (id: string, n: number) =>
    setCart((c) => {
      const next = { ...c };
      if (n <= 0) delete next[id]; else next[id] = n;
      return next;
    });

  const lines = Object.entries(cart).map(([id, quantity]) => ({ p: byId.get(id)!, quantity }));
  const subtotal = lines.reduce((s, l) => s + l.p.price * l.quantity, 0);
  const total = Math.max(0, subtotal - (Number(discount) || 0));
  const paying = method === "CREDIT" ? 0 : tendered === "" ? total : Number(tendered) || 0;

  function checkout() {
    run(async () => {
      const res = await createSale({
        warehouseId, customerId, discount: Number(discount) || 0,
        items: lines.map((l) => ({ productId: l.p.id, quantity: l.quantity, discount: 0 })),
        payment: { method, amount: paying },
      });
      if (res.ok && Number(res.change) > 0) toast.info(`Change due: ${fmt(Number(res.change))}`);
      return res;
    }, "Sale completed", () => { setCart({}); setTendered(""); setDiscount("0"); setCustomerId(""); });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_24rem]">
      <section className="space-y-3">
        <Input
          autoFocus placeholder="Search name, SKU or scan barcode…" value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            const exact = products.find((p) => p.barcode && p.barcode === q.trim());
            if (exact) { add(exact); setQ(""); }
          }}
        />
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((p) => (
            <button key={p.id} type="button" onClick={() => add(p)} disabled={p.stock !== null && p.stock <= 0}
              className="rounded-lg border bg-card p-3 text-left text-sm hover:border-primary disabled:opacity-50">
              <p className="font-medium">{p.name}</p>
              <p className="text-xs text-muted-foreground">{p.sku || "—"} · {p.stock === null ? "untracked" : `${p.stock} in stock`}</p>
              <p className="mt-1 font-semibold">{fmt(p.price)}</p>
            </button>
          ))}
          {shown.length === 0 && <p className="text-sm text-muted-foreground">No products match.</p>}
        </div>
      </section>

      <aside className="h-fit space-y-3 rounded-xl border bg-card p-4 text-sm">
        <p className="font-medium">Cart</p>
        {lines.length === 0 ? <p className="text-muted-foreground">Cart is empty.</p> : (
          <div className="divide-y">
            {lines.map((l) => (
              <div key={l.p.id} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0"><p className="truncate">{l.p.name}</p><p className="text-xs text-muted-foreground">{fmt(l.p.price)}</p></div>
                <div className="flex items-center gap-1">
                  <Input type="number" min="0" className="h-8 w-16" value={l.quantity} onChange={(e) => setQty(l.p.id, Math.floor(Number(e.target.value)))} />
                  <span className="w-20 text-right">{fmt(l.p.price * l.quantity)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
        <select className="h-9 w-full rounded-md border bg-background px-2" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
          {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
        <select className="h-9 w-full rounded-md border bg-background px-2" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
          <option value="">Walk-in customer</option>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="h-9 w-full rounded-md border bg-background px-2" value={method} onChange={(e) => setMethod(e.target.value)}>
          {["CASH", "MOBILE_MONEY", "CARD", "BANK_TRANSFER", "CREDIT"].map((m) => <option key={m} value={m}>{m.replace("_", " ")}</option>)}
        </select>
        <div className="grid grid-cols-2 gap-2">
          <Input type="number" min="0" placeholder="Discount" value={discount} onChange={(e) => setDiscount(e.target.value)} />
          <Input type="number" min="0" placeholder={`Paid (${total.toFixed(2)})`} value={tendered} disabled={method === "CREDIT"} onChange={(e) => setTendered(e.target.value)} />
        </div>
        <div className="flex justify-between text-base font-semibold"><span>Total</span><span>{fmt(total)}</span></div>
        <Button className="w-full" disabled={pending || lines.length === 0 || !warehouseId} onClick={checkout}>Complete sale</Button>
        <p className="text-xs text-muted-foreground">Prices and stock are verified on the server at checkout.</p>
      </aside>
    </div>
  );
}
