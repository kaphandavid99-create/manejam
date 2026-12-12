"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useRun } from "@/components/use-run";
import { formatMoney } from "@/lib/utilities/format";
import { grantPlan, markInvoicePaid, setOrganizationStatus, updatePlan } from "@/app/admin/actions";

const selectClass = "h-9 w-full rounded-lg border bg-transparent px-2 text-sm";

export function OrgControls({ id, status, plans }: { id: string; status: string; plans: { code: string; name: string }[] }) {
  const { pending, run } = useRun();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState(plans[0]?.code ?? "");
  const [days, setDays] = useState("30");
  const active = status === "ACTIVE";
  return (
    <div className="flex items-center justify-end gap-2">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger
          render={<Button variant="outline" size="sm" disabled={pending || plans.length === 0} />}
        >
          Grant plan
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Grant subscription</DialogTitle>
            <DialogDescription>Apply a plan to this organization for a number of days.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <label className="block space-y-1 text-sm">
              <span className="text-muted-foreground">Plan</span>
              <select className={selectClass} value={code} onChange={(e) => setCode(e.target.value)}>
                {plans.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span className="text-muted-foreground">Days</span>
              <Input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} />
            </label>
          </div>
          <DialogFooter>
            <Button
              disabled={pending}
              onClick={() => run(() => grantPlan({ organizationId: id, planCode: code, days }), "Plan granted", () => setOpen(false))}
            >
              Grant plan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Button
        size="sm"
        variant="outline"
        className={active ? "text-destructive hover:text-destructive" : ""}
        disabled={pending}
        onClick={() => run(() => setOrganizationStatus({ id, status: active ? "SUSPENDED" : "ACTIVE" }), "Updated")}
      >
        {active ? "Suspend" : "Reactivate"}
      </Button>
    </div>
  );
}

export function MarkPaidButton({ id }: { id: string }) {
  const { pending, run } = useRun();
  return <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => markInvoicePaid(id), "Invoice settled")}>Mark paid</Button>;
}

type PlanRow = {
  id: string; code: string; name: string; currency: string; isActive: boolean;
  priceMonthly: string; priceYearly: string;
  maxUsers: string; maxStudents: string; maxProducts: string;
};

export function PlanEditor({ plan }: { plan: PlanRow }) {
  const { pending, run } = useRun();
  const [f, setF] = useState(plan);
  const set = (k: keyof PlanRow) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const field = (k: keyof PlanRow, label: string) => (
    <label key={k} className="space-y-1 text-xs text-muted-foreground">
      {label}
      <Input className="h-8" inputMode="decimal" value={String(f[k])} onChange={set(k)} />
    </label>
  );
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border bg-card">
      <div className="flex items-start justify-between gap-2 border-b px-4 py-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{plan.name}</p>
          <p className="text-xs text-muted-foreground">
            {formatMoney(plan.priceMonthly, plan.currency)}/mo · {formatMoney(plan.priceYearly, plan.currency)}/yr
          </p>
        </div>
        <Badge variant={f.isActive ? "secondary" : "outline"}>{f.isActive ? "Active" : "Inactive"}</Badge>
      </div>
      <div className="space-y-3 p-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {field("priceMonthly", "Monthly price")}
          {field("priceYearly", "Yearly price")}
          {field("maxUsers", "Max users")}
          {field("maxStudents", "Max students")}
          {field("maxProducts", "Max products")}
        </div>
        <div className="flex items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} />
            Plan active
          </label>
          <Button size="sm" disabled={pending} onClick={() => run(() => updatePlan(f), "Plan saved")}>Save</Button>
        </div>
      </div>
    </div>
  );
}
