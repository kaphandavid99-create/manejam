"use client";

import { useState, useTransition } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { updateOrganization } from "@/app/(dashboard)/settings/actions";
import type { Signatory } from "@/lib/services/report-card";

type Props = {
  initial: { name: string; email: string; phone: string; address: string; city: string; country: string; currency: string; timezone: string; dateFormat: string; modules: string[]; signatories: Signatory[] };
  modules: { key: string; label: string }[];
};

const MAX_SIGNATORIES = 4;

export function OrgSettingsForm({ initial, modules }: Props) {
  const [form, setForm] = useState(initial);
  const [pending, start] = useTransition();
  const field = (k: keyof Omit<Props["initial"], "modules" | "signatories">) => ({
    value: form[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value }),
  });

  const setSignatory = (i: number, patch: Partial<Signatory>) =>
    setForm({ ...form, signatories: form.signatories.map((s, j) => (j === i ? { ...s, ...patch } : s)) });

  const save = () =>
    start(async () => {
      const res = await updateOrganization(form);
      if (res.ok) toast.success("Settings saved");
      else toast.error(res.error);
    });

  return (
    <div className="max-w-2xl space-y-6 rounded-xl border bg-card p-6">
      <div className="space-y-1.5"><Label htmlFor="name">Organization name</Label><Input id="name" {...field("name")} /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="email">Contact email</Label><Input id="email" type="email" {...field("email")} /></div>
        <div className="space-y-1.5"><Label htmlFor="phone">Phone</Label><Input id="phone" {...field("phone")} /></div>
        <div className="space-y-1.5"><Label htmlFor="address">Address</Label><Input id="address" {...field("address")} /></div>
        <div className="space-y-1.5"><Label htmlFor="city">City</Label><Input id="city" {...field("city")} /></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="space-y-1.5"><Label htmlFor="country">Country</Label><Input id="country" maxLength={2} {...field("country")} /></div>
        <div className="space-y-1.5"><Label htmlFor="currency">Currency</Label><Input id="currency" maxLength={3} {...field("currency")} /></div>
        <div className="space-y-1.5"><Label htmlFor="timezone">Timezone</Label><Input id="timezone" {...field("timezone")} /></div>
        <div className="space-y-1.5">
          <Label htmlFor="dateFormat">Date format</Label>
          <select id="dateFormat" className="h-8 w-full rounded-lg border bg-transparent px-2 text-sm" {...field("dateFormat")}>
            <option>DD/MM/YYYY</option><option>MM/DD/YYYY</option><option>YYYY-MM-DD</option>
          </select>
        </div>
      </div>
      <div className="space-y-2">
        <Label>Active modules</Label>
        <div className="grid gap-2 sm:grid-cols-2">
          {modules.map((m) => {
            const on = form.modules.includes(m.key);
            return (
              <button
                key={m.key} type="button"
                onClick={() => setForm({ ...form, modules: on ? form.modules.filter((k) => k !== m.key) : [...form.modules, m.key] })}
                className={cn("rounded-lg border px-3 py-2 text-left text-sm", on ? "border-brand ring-1 ring-brand" : "hover:bg-muted")}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>
      <div className="space-y-3">
        <div>
          <Label>Report card signatures</Label>
          <p className="mt-1 text-xs text-muted-foreground">
            Names shown in the signature blocks on student report cards — e.g. the Head of School or Principal.
          </p>
        </div>
        <div className="space-y-2">
          {form.signatories.map((s, i) => (
            <div key={i} className="flex items-center gap-2">
              <Input
                value={s.title}
                onChange={(e) => setSignatory(i, { title: e.target.value })}
                placeholder="Title (e.g. Head of School)"
                className="sm:max-w-44"
                maxLength={40}
              />
              <Input
                value={s.name}
                onChange={(e) => setSignatory(i, { name: e.target.value })}
                placeholder="Full name"
                maxLength={80}
              />
              <Button
                type="button" variant="ghost" size="icon-sm" aria-label="Remove signatory"
                onClick={() => setForm({ ...form, signatories: form.signatories.filter((_, j) => j !== i) })}
              >
                <X className="size-4" />
              </Button>
            </div>
          ))}
          {form.signatories.length === 0 && (
            <p className="text-xs text-muted-foreground">No signatories yet — report cards will show blank signature lines.</p>
          )}
        </div>
        {form.signatories.length < MAX_SIGNATORIES && (
          <Button
            type="button" variant="outline" size="sm" className="gap-1.5"
            onClick={() => setForm({ ...form, signatories: [...form.signatories, { title: "", name: "" }] })}
          >
            <Plus className="size-4" /> Add signatory
          </Button>
        )}
      </div>
      <Button onClick={save} disabled={pending}>{pending ? "Saving…" : "Save changes"}</Button>
    </div>
  );
}
