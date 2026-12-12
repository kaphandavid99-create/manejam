"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminUpdateVotingSettings } from "@/app/admin/voting-actions";

export function VotingSettingsForm({ initial }: { initial: Record<string, unknown> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [f, setF] = useState({
    commissionPercent: String(initial.commissionPercent ?? 10),
    minPricePerVote: String(initial.minPricePerVote ?? 0),
    maxPricePerVote: String(initial.maxPricePerVote ?? 10000000),
    supportedCurrencies: (initial.supportedCurrencies as string[] ?? ["XAF"]).join(", "),
    payoutHoldingDays: String(initial.payoutHoldingDays ?? 7),
    maxActiveEventsDefault: String(initial.maxActiveEventsDefault ?? 3),
    maxCandidatesDefault: String(initial.maxCandidatesDefault ?? 50),
    paidVotingEnabledDefault: Boolean(initial.paidVotingEnabledDefault ?? true),
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  const submit = () =>
    start(async () => {
      const r = await adminUpdateVotingSettings(f);
      if (!r.ok) { toast.error(r.error); return; }
      toast.success("Voting settings saved");
      router.refresh();
    });

  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <div className="space-y-1"><Label>Platform commission (%)</Label><Input type="number" min={0} max={100} step="0.01" value={f.commissionPercent} onChange={(e) => set("commissionPercent", e.target.value)} /></div>
      <div className="space-y-1"><Label>Payout holding period (days)</Label><Input type="number" min={0} max={365} value={f.payoutHoldingDays} onChange={(e) => set("payoutHoldingDays", e.target.value)} /></div>
      <div className="space-y-1"><Label>Min price per vote</Label><Input type="number" min={0} value={f.minPricePerVote} onChange={(e) => set("minPricePerVote", e.target.value)} /></div>
      <div className="space-y-1"><Label>Max price per vote</Label><Input type="number" min={0} value={f.maxPricePerVote} onChange={(e) => set("maxPricePerVote", e.target.value)} /></div>
      <div className="space-y-1 sm:col-span-2"><Label>Supported currencies (comma separated)</Label><Input value={f.supportedCurrencies} onChange={(e) => set("supportedCurrencies", e.target.value)} placeholder="XAF, EUR, USD" /></div>
      <div className="space-y-1"><Label>Default max active events / plan</Label><Input type="number" min={1} value={f.maxActiveEventsDefault} onChange={(e) => set("maxActiveEventsDefault", e.target.value)} /></div>
      <div className="space-y-1"><Label>Default max candidates / event</Label><Input type="number" min={1} value={f.maxCandidatesDefault} onChange={(e) => set("maxCandidatesDefault", e.target.value)} /></div>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" checked={f.paidVotingEnabledDefault} onChange={(e) => set("paidVotingEnabledDefault", e.target.checked)} />
        Allow paid voting by default on plans without explicit voting limits
      </label>
      <div className="sm:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save settings"}</Button></div>
    </form>
  );
}
