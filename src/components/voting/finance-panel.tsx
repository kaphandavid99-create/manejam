"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestPayout, cancelPayout } from "@/app/(dashboard)/voting/finance/actions";
import { formatMoney, formatDate } from "@/lib/utilities/format";

const inputCls = "h-9 rounded-lg border bg-transparent px-3 text-sm";

export function PayoutForm({ available, currency }: { available: string; currency: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [f, setF] = useState({ amount: "", method: "MTN_MOMO" as "MTN_MOMO" | "ORANGE_MONEY" | "BANK_TRANSFER", phone: "", accountName: "", accountNumber: "", bankName: "" });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  const submit = () =>
    start(async () => {
      const r = await requestPayout(f);
      if (!r.ok) { toast.error(r.error); return; }
      toast.success("Payout request submitted for review");
      router.refresh();
    });

  return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <h3 className="text-sm font-semibold">Request a payout</h3>
      <p className="text-xs text-muted-foreground">Available balance: <strong>{formatMoney(available, currency)}</strong>. Requests are reviewed and paid by the platform team.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1"><Label>Amount</Label><Input type="number" min={1} value={f.amount} onChange={(e) => set("amount", e.target.value)} placeholder="0" /></div>
        <div className="space-y-1">
          <Label>Method</Label>
          <select className={`${inputCls} w-full`} value={f.method} onChange={(e) => set("method", e.target.value as typeof f.method)}>
            <option value="MTN_MOMO">MTN Mobile Money</option>
            <option value="ORANGE_MONEY">Orange Money</option>
            <option value="BANK_TRANSFER">Bank transfer</option>
          </select>
        </div>
        {f.method !== "BANK_TRANSFER" ? (
          <div className="space-y-1 sm:col-span-2"><Label>Payout phone number</Label><Input value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="2376XXXXXXXX" /></div>
        ) : (
          <>
            <div className="space-y-1"><Label>Account name</Label><Input value={f.accountName} onChange={(e) => set("accountName", e.target.value)} /></div>
            <div className="space-y-1"><Label>Account number / IBAN</Label><Input value={f.accountNumber} onChange={(e) => set("accountNumber", e.target.value)} /></div>
            <div className="space-y-1 sm:col-span-2"><Label>Bank name (optional)</Label><Input value={f.bankName} onChange={(e) => set("bankName", e.target.value)} /></div>
          </>
        )}
      </div>
      <Button size="sm" onClick={submit} disabled={pending || !f.amount}>{pending ? "Submitting…" : "Request payout"}</Button>
    </div>
  );
}

export function PayoutList({ payouts, canManage, timezone }: {
  payouts: { id: string; amount: unknown; currency: string; method: string; status: string; reference: string | null; createdAt: Date | string; processedAt: Date | string | null }[];
  canManage: boolean; timezone: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (payouts.length === 0) return <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">No payout requests yet.</p>;
  return (
    <ul className="space-y-1.5">
      {payouts.map((p) => (
        <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
          <span>
            {formatMoney(p.amount as string, p.currency)} · {p.method.replace("_", " ").toLowerCase()}
            {p.reference && <span className="ml-2 font-mono text-xs text-muted-foreground">{p.reference}</span>}
          </span>
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            {p.status.toLowerCase()} · {formatDate(p.createdAt, timezone)}
            {canManage && p.status === "PENDING" && (
              <Button variant="ghost" size="sm" disabled={pending}
                onClick={() => start(async () => {
                  const r = await cancelPayout(p.id);
                  if (r.ok) { toast.success("Payout cancelled"); router.refresh(); } else toast.error(r.error);
                })}>
                Cancel
              </Button>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
