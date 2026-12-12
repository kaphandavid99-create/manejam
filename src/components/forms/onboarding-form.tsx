"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Briefcase, GraduationCap, Layers, Vote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { modulesForType } from "@/lib/modules";
import { createOrganization } from "@/app/onboarding/actions";

type OrgType = "SCHOOL" | "BUSINESS" | "HYBRID" | "VOTING";

const TYPES: { value: OrgType; label: string; text: string; icon: typeof Layers }[] = [
  { value: "SCHOOL", label: "School", text: "Students, classes, exams and fees", icon: GraduationCap },
  { value: "BUSINESS", label: "Business", text: "Inventory, sales, finance and staff", icon: Briefcase },
  { value: "HYBRID", label: "Both", text: "School and business tools together", icon: Layers },
  { value: "VOTING", label: "Voting polls", text: "Elections, polls and paid voting", icon: Vote },
];

const STEPS = ["Type", "Details", "Modules"];

export function OnboardingForm() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [step, setStep] = useState(0);
  const [type, setType] = useState<OrgType>("SCHOOL");
  const [form, setForm] = useState({ name: "", email: "", phone: "", address: "", country: "CM", currency: "XAF", timezone: "Africa/Douala" });
  const available = modulesForType(type);
  const [selected, setSelected] = useState<string[]>(() => modulesForType("SCHOOL").map((m) => m.key));

  const pickType = (t: OrgType) => {
    setType(t);
    setSelected(modulesForType(t).map((m) => m.key));
  };
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  const next = () => {
    if (step === 1 && form.name.trim().length < 2) {
      toast.error("Enter your organization name");
      return;
    }
    setStep(step + 1);
  };

  const submit = () =>
    start(async () => {
      const res = await createOrganization({ ...form, type, modules: selected });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Workspace created");
      router.push("/dashboard");
      router.refresh();
    });

  return (
    <div className="w-full max-w-xl space-y-8">
      <ol className="flex items-center gap-2 text-xs font-medium">
        {STEPS.map((s, i) => (
          <li key={s} className="flex flex-1 items-center gap-2">
            <span className={cn("grid size-6 place-items-center rounded-full border", i <= step ? "border-brand bg-brand text-white" : "text-muted-foreground")}>{i + 1}</span>
            <span className={i <= step ? "text-foreground" : "text-muted-foreground"}>{s}</span>
            {i < STEPS.length - 1 && <span className="h-px flex-1 bg-border" />}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <div className="space-y-3">
          <h1 className="text-2xl font-semibold tracking-tight text-primary">What are you managing?</h1>
          {TYPES.map(({ value, label, text, icon: Icon }) => (
            <button
              key={value} type="button" onClick={() => pickType(value)}
              className={cn("flex w-full items-center gap-4 rounded-lg border bg-card p-4 text-left transition-colors", type === value ? "border-brand ring-1 ring-brand" : "hover:bg-muted")}
            >
              <Icon className="size-5 text-brand" />
              <span><span className="block font-medium">{label}</span><span className="text-sm text-muted-foreground">{text}</span></span>
            </button>
          ))}
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <h1 className="text-2xl font-semibold tracking-tight text-primary">Organization details</h1>
          <div className="space-y-1.5"><Label htmlFor="name">Name</Label><Input id="name" value={form.name} onChange={set("name")} placeholder="Bright Future Academy" /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="email">Contact email</Label><Input id="email" type="email" value={form.email} onChange={set("email")} /></div>
            <div className="space-y-1.5"><Label htmlFor="phone">Phone</Label><Input id="phone" value={form.phone} onChange={set("phone")} /></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="address">Address</Label><Input id="address" value={form.address} onChange={set("address")} /></div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5"><Label htmlFor="country">Country (ISO)</Label><Input id="country" maxLength={2} value={form.country} onChange={set("country")} /></div>
            <div className="space-y-1.5"><Label htmlFor="currency">Currency</Label><Input id="currency" maxLength={3} value={form.currency} onChange={set("currency")} /></div>
            <div className="space-y-1.5"><Label htmlFor="timezone">Timezone</Label><Input id="timezone" value={form.timezone} onChange={set("timezone")} /></div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <h1 className="text-2xl font-semibold tracking-tight text-primary">Choose your modules</h1>
          <p className="text-sm text-muted-foreground">You can change these later in settings.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {available.map((m) => {
              const on = selected.includes(m.key);
              return (
                <button
                  key={m.key} type="button"
                  onClick={() => setSelected(on ? selected.filter((k) => k !== m.key) : [...selected, m.key])}
                  className={cn("rounded-lg border bg-card p-3 text-left text-sm", on ? "border-brand ring-1 ring-brand" : "hover:bg-muted")}
                >
                  <span className="block font-medium">{m.label}</span>
                  <span className="text-xs text-muted-foreground">{m.description}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex justify-between">
        <Button variant="ghost" disabled={step === 0 || pending} onClick={() => setStep(step - 1)}>Back</Button>
        {step < 2 ? (
          <Button onClick={next}>Continue</Button>
        ) : (
          <Button onClick={submit} disabled={pending || selected.length === 0}>{pending ? "Creating…" : "Create workspace"}</Button>
        )}
      </div>
    </div>
  );
}
