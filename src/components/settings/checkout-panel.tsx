"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRun } from "@/components/use-run";
import { checkInvoice, startCheckout } from "@/app/(dashboard)/settings/billing/actions";

type Plan = { code: string; name: string; monthly: string | null; yearly: string | null; current: boolean };
type Provider = { id: string; label: string; kind: string; configured: boolean; hint: string };

export function CheckoutPanel({ plans, providers }: { plans: Plan[]; providers: Provider[] }) {
  const { pending, run } = useRun();
  const [planCode, setPlanCode] = useState(plans.find((p) => p.monthly && !p.current)?.code ?? plans.find((p) => p.monthly)?.code ?? "");
  const [period, setPeriod] = useState<"MONTHLY" | "YEARLY">("MONTHLY");
  const [method, setMethod] = useState(providers.find((p) => p.configured)?.id ?? "");
  const [phone, setPhone] = useState("");
  const provider = providers.find((p) => p.id === method);
  const plan = plans.find((p) => p.code === planCode);

  if (!plans.some((p) => p.monthly)) return null;
  return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <p className="font-medium">Upgrade or renew</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <select className="h-9 rounded-md border bg-background px-2 text-sm" value={planCode} onChange={(e) => setPlanCode(e.target.value)}>
          {plans.filter((p) => p.monthly).map((p) => <option key={p.code} value={p.code}>{p.name}{p.current ? " (current)" : ""}</option>)}
        </select>
        <select className="h-9 rounded-md border bg-background px-2 text-sm" value={period} onChange={(e) => setPeriod(e.target.value as "MONTHLY" | "YEARLY")}>
          <option value="MONTHLY">Monthly{plan?.monthly ? ` - ${plan.monthly}` : ""}</option>
          <option value="YEARLY">Yearly{plan?.yearly ? ` - ${plan.yearly}` : ""}</option>
        </select>
        <select className="h-9 rounded-md border bg-background px-2 text-sm" value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="">Payment method…</option>
          {providers.map((p) => <option key={p.id} value={p.id} disabled={!p.configured}>{p.label}{p.configured ? "" : " (not available)"}</option>)}
        </select>
        {provider?.kind === "mobile" && <Input placeholder="Phone, e.g. 2376XXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} />}
      </div>
      {provider && !provider.configured && <p className="text-xs text-muted-foreground">{provider.hint}</p>}
      <Button disabled={pending || !planCode || !provider?.configured}
        onClick={() => run(async () => {
          const r = await startCheckout({ planCode, period, method, phone });
          if (r.ok && r.checkoutUrl) {
            window.location.assign(r.checkoutUrl);
            return r;
          }
          if (r.ok) toast.info(r.message, { duration: 15000 });
          return r;
        }, "Checkout started")}>
        Pay now
      </Button>
      {providers.every((p) => !p.configured) && <p className="text-xs text-muted-foreground">No payment provider is configured on this server yet. Set the provider credentials from the setup guide.</p>}
    </div>
  );
}

export function CheckInvoiceButton({ id }: { id: string }) {
  const { pending, run } = useRun();
  return (
    <Button size="sm" variant="outline" disabled={pending} onClick={() => run(async () => {
      const r = await checkInvoice(id);
      if (r.ok && r.status !== "PAID") toast.info("Still waiting for payment.");
      return r;
    }, "Status updated")}>
      Check status
    </Button>
  );
}
