"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRun } from "@/components/use-run";
import { returnSaleItems } from "@/app/(dashboard)/business/pos/actions";

const METHODS = ["CASH", "BANK_TRANSFER", "MTN_MOMO", "ORANGE_MONEY", "CARD", "OTHER"] as const;

export type ReturnItem = { saleItemId: string; name: string; quantity: number; returnedQty: number; unitPrice: string };

export function ReturnSaleForm({ saleId, items }: { saleId: string; items: ReturnItem[] }) {
  const { pending, run } = useRun();
  const [qtys, setQtys] = useState<Record<string, string>>({});
  const [method, setMethod] = useState<(typeof METHODS)[number]>("CASH");
  const [reference, setReference] = useState("");

  const lines = items
    .map((i) => ({ item: i, qty: Math.min(Number(qtys[i.saleItemId]) || 0, i.quantity - i.returnedQty) }))
    .filter((l) => l.qty > 0);

  const submit = () =>
    run(
      () => returnSaleItems({ saleId, items: lines.map((l) => ({ saleItemId: l.item.saleItemId, quantity: l.qty })), method, reference }),
      "Return processed — stock restocked and refund recorded",
      () => setQtys({}),
    );

  return (
    <div className="space-y-3 rounded-xl border bg-card p-4 text-sm">
      <p className="font-medium">Return items</p>
      <div className="space-y-2">
        {items.map((i) => {
          const left = i.quantity - i.returnedQty;
          return (
            <div key={i.saleItemId} className="flex flex-wrap items-center gap-2">
              <span className="min-w-32 flex-1">
                {i.name} <span className="text-xs text-muted-foreground">({left} returnable)</span>
              </span>
              <Input
                type="number" min={0} max={left} className="w-20" disabled={left === 0}
                value={qtys[i.saleItemId] ?? ""} placeholder="0"
                onChange={(e) => setQtys({ ...qtys, [i.saleItemId]: e.target.value })}
              />
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select className="h-9 rounded-lg border bg-transparent px-2 text-sm" value={method} onChange={(e) => setMethod(e.target.value as typeof method)}>
          {METHODS.map((m) => <option key={m} value={m}>{m.replaceAll("_", " ")}</option>)}
        </select>
        <Input placeholder="Refund reference (optional)" className="w-56" value={reference} onChange={(e) => setReference(e.target.value)} />
        <Button size="sm" disabled={pending || lines.length === 0} onClick={submit}>{pending ? "Processing…" : "Process return"}</Button>
      </div>
      <p className="text-xs text-muted-foreground">Returned stock goes back to the sale&apos;s warehouse. The refund is capped at what the customer actually paid; any remainder reduces their balance.</p>
    </div>
  );
}
