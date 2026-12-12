"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRun } from "@/components/use-run";
import { applyStocktake } from "@/app/(dashboard)/business/products/actions";

export type StocktakeProduct = { id: string; name: string; sku: string; current: number };

export function StocktakeForm({ warehouses, products, warehouseId, canCount }: {
  warehouses: { id: string; name: string }[];
  products: StocktakeProduct[];
  warehouseId: string;
  canCount: boolean;
}) {
  const router = useRouter();
  const { pending, run } = useRun();
  const [wh, setWh] = useState(warehouseId);
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");

  const rows = products.map((p) => ({ ...p, counted: counts[p.id] ?? String(p.current) }));
  const changed = rows.filter((r) => Number(r.counted) !== r.current);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select
          className="h-9 rounded-lg border bg-transparent px-2 text-sm"
          value={wh}
          onChange={(e) => { setWh(e.target.value); setCounts({}); router.push(`/business/stocktake?w=${e.target.value}`); }}
        >
          {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
        <Input placeholder="Count note (optional)" className="w-64" value={note} onChange={(e) => setNote(e.target.value)} />
        {canCount && (
          <Button size="sm" disabled={pending || changed.length === 0}
            onClick={() => run(() => applyStocktake({ warehouseId: wh, note, counts: rows.map((r) => ({ productId: r.id, counted: Number(r.counted) || 0 })) }), `${changed.length} stock adjustments applied`, () => setCounts({}))}>
            {pending ? "Applying…" : `Apply count (${changed.length} changed)`}
          </Button>
        )}
      </div>
      {!canCount && <p className="text-sm text-muted-foreground">You have read-only access to stocktakes.</p>}
      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed bg-card p-10 text-center text-sm text-muted-foreground">No stock-tracked products.</p>
      ) : (
        <div className="divide-y rounded-xl border bg-card text-sm">
          {rows.map((r) => {
            const diff = (Number(r.counted) || 0) - r.current;
            return (
              <div key={r.id} className="flex items-center gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{r.name} <span className="font-mono text-xs text-muted-foreground">{r.sku}</span></p>
                  <p className="text-xs text-muted-foreground">System: {r.current}</p>
                </div>
                <Input
                  type="number" min={0} className="w-24 text-right" disabled={!canCount}
                  value={r.counted}
                  onChange={(e) => setCounts({ ...counts, [r.id]: e.target.value })}
                />
                {diff !== 0 && <span className={`w-16 text-right text-xs ${diff > 0 ? "text-emerald-600" : "text-destructive"}`}>{diff > 0 ? `+${diff}` : diff}</span>}
              </div>
            );
          })}
        </div>
      )}
      <p className="text-xs text-muted-foreground">Prefilled with system quantities — edit only what you physically counted, then apply. Differences are recorded as stock adjustments.</p>
    </div>
  );
}
