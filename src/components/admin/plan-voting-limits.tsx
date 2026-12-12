"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminUpdatePlanVotingLimits } from "@/app/admin/voting-actions";

const inputCls = "h-8 rounded-lg border bg-transparent px-2 text-sm";

export function PlanVotingLimits({ plan }: {
  plan: { id: string; code: string; name: string; voting: { maxActiveEvents: number | null; maxCandidatesPerEvent: number | null; allowPaidVoting: boolean } | null };
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [f, setF] = useState({
    maxActiveEvents: plan.voting?.maxActiveEvents != null ? String(plan.voting.maxActiveEvents) : "",
    maxCandidatesPerEvent: plan.voting?.maxCandidatesPerEvent != null ? String(plan.voting.maxCandidatesPerEvent) : "",
    allowPaidVoting: plan.voting?.allowPaidVoting ?? true,
  });

  const submit = () =>
    start(async () => {
      const r = await adminUpdatePlanVotingLimits({ planId: plan.id, ...f });
      if (!r.ok) { toast.error(r.error); return; }
      toast.success(`${plan.name} voting limits saved`);
      router.refresh();
    });

  return (
    <div className="grid items-end gap-3 rounded-lg border p-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
      <div className="space-y-1">
        <Label className="text-xs">{plan.name} — max active events</Label>
        <Input className={inputCls} type="number" min={1} placeholder="Platform default" value={f.maxActiveEvents} onChange={(e) => setF((s) => ({ ...s, maxActiveEvents: e.target.value }))} />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Max candidates / event</Label>
        <Input className={inputCls} type="number" min={1} placeholder="Platform default" value={f.maxCandidatesPerEvent} onChange={(e) => setF((s) => ({ ...s, maxCandidatesPerEvent: e.target.value }))} />
      </div>
      <label className="flex items-center gap-2 pb-1 text-sm">
        <input type="checkbox" checked={f.allowPaidVoting} onChange={(e) => setF((s) => ({ ...s, allowPaidVoting: e.target.checked }))} />
        Paid voting
      </label>
      <Button size="sm" variant="secondary" onClick={submit} disabled={pending}>{pending ? "…" : "Save"}</Button>
    </div>
  );
}
