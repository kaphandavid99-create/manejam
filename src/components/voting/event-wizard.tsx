"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { ImageUploadField } from "@/components/voting/image-upload";
import { createVotingEvent, updateVotingEvent } from "@/app/(dashboard)/voting/actions";
import { VOTING_EVENT_CATEGORIES } from "@/lib/validation/voting";
import type { EventWizardInitial } from "@/lib/voting/event-wizard-initial";
import { cn } from "@/lib/utils";

export type { EventWizardInitial } from "@/lib/voting/event-wizard-initial";

type WizardSettings = { minPricePerVote: number; maxPricePerVote: number; supportedCurrencies: string[] };
type WizardLimits = { allowPaidVoting: boolean };

const STEPS = ["Basics", "Voting rules", "Schedule & visibility", "Review"];

const inputCls = "h-9 rounded-lg border bg-transparent px-3 text-sm";
const labelCls = "text-xs font-medium text-muted-foreground";

export function EventWizard({ currency, settings, limits, eventId, initial }: {
  currency: string; settings: WizardSettings; limits: WizardLimits;
  eventId?: string; initial?: EventWizardInitial;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [pending, start] = useTransition();
  const [f, setF] = useState({
    title: "", description: "", eventCategory: "GENERAL", coverImageUrl: "", logoUrl: "", rules: "",
    mode: "FREE" as "FREE" | "PAID", access: "PUBLIC" as "PUBLIC" | "INVITE_ONLY",
    resultsVisibility: "AFTER_CLOSE" as "LIVE" | "AFTER_CLOSE" | "HIDDEN",
    isSecretBallot: false, pricePerVote: "", currency, minVotes: "1", maxVotes: "",
    maxVotesPerVoter: "1", requireEmail: false, requirePhone: false,
    votingOpensAt: "", votingClosesAt: "",
    ...initial,
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  const payload = {
    ...f,
    pricePerVote: f.mode === "PAID" ? f.pricePerVote : undefined,
    currency: f.mode === "PAID" ? f.currency : "",
    minVotes: Number(f.minVotes) || 1,
    maxVotes: f.maxVotes ? Number(f.maxVotes) : undefined,
    maxVotesPerVoter: Number(f.maxVotesPerVoter) || 1,
    votingOpensAt: f.votingOpensAt ? new Date(f.votingOpensAt).toISOString() : "",
    votingClosesAt: f.votingClosesAt ? new Date(f.votingClosesAt).toISOString() : "",
  };

  const submit = () =>
    start(async () => {
      if (eventId) {
        const r = await updateVotingEvent(eventId, payload);
        if (!r.ok) { toast.error(r.error); return; }
        toast.success("Event updated");
        router.push(`/voting/${eventId}`);
        router.refresh();
        return;
      }
      const r = await createVotingEvent(payload);
      if (!r.ok) { toast.error(r.error); return; }
      toast.success("Event saved as draft");
      router.push(`/voting/${r.id}`);
    });

  const canNext =
    step === 0 ? f.title.trim().length >= 3
    : step === 1 ? f.mode !== "PAID" || Number(f.pricePerVote) > 0
    : true;

  return (
    <div className="space-y-6">
      <ol className="flex flex-wrap gap-2 text-xs">
        {STEPS.map((s, i) => (
          <li key={s} className={cn("rounded-full border px-3 py-1", i === step ? "border-brand bg-brand/10 font-medium text-foreground" : i < step ? "text-muted-foreground" : "text-muted-foreground/60")}>
            {i + 1}. {s}
          </li>
        ))}
      </ol>

      <Card>
        <CardContent className="space-y-4 pt-6">
          {step === 0 && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="title">Event title</Label>
                <Input id="title" value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Best Employee 2026" maxLength={140} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="desc">Description</Label>
                <Textarea id="desc" value={f.description} onChange={(e) => set("description", e.target.value)} rows={4} placeholder="What is this vote about?" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <select className={cn(inputCls, "w-full")} value={f.eventCategory} onChange={(e) => set("eventCategory", e.target.value as typeof f.eventCategory)}>
                    {VOTING_EVENT_CATEGORIES.map((c) => <option key={c} value={c}>{c.charAt(0) + c.slice(1).toLowerCase()}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Cover image</Label>
                  <ImageUploadField kind="voting" value={f.coverImageUrl} onChange={(v) => set("coverImageUrl", v)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Logo</Label>
                  <ImageUploadField kind="voting" value={f.logoUrl} onChange={(v) => set("logoUrl", v)} />
                </div>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div className="space-y-2">
                <Label>Voting mode</Label>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(["FREE", "PAID"] as const).map((m) => (
                    <button
                      key={m} type="button" onClick={() => set("mode", m)} disabled={m === "PAID" && !limits.allowPaidVoting}
                      className={cn("rounded-xl border p-4 text-left text-sm transition-colors", f.mode === m ? "border-brand bg-brand/5" : "hover:bg-muted/50", m === "PAID" && !limits.allowPaidVoting && "opacity-50")}
                    >
                      <div className="font-medium">{m === "FREE" ? "Free voting" : "Paid voting"}</div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {m === "FREE" ? "Voters cast votes at no cost." : `Voters pay per vote bundle. Platform commission applies (currently configured by the platform owner). Price must be ${settings.minPricePerVote}–${settings.maxPricePerVote}.`}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {f.mode === "PAID" && (
                <div className="grid gap-4 rounded-xl border bg-muted/30 p-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="price">Price per vote</Label>
                    <Input id="price" type="number" min={settings.minPricePerVote} value={f.pricePerVote} onChange={(e) => set("pricePerVote", e.target.value)} placeholder="100" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Currency</Label>
                    <select className={cn(inputCls, "w-full")} value={f.currency} onChange={(e) => set("currency", e.target.value)}>
                      {settings.supportedCurrencies.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="minv">Min votes per purchase</Label>
                    <Input id="minv" type="number" min={1} value={f.minVotes} onChange={(e) => set("minVotes", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="maxv">Max votes per purchase (optional)</Label>
                    <Input id="maxv" type="number" min={1} value={f.maxVotes} onChange={(e) => set("maxVotes", e.target.value)} placeholder="Unlimited" />
                  </div>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="mv">Max votes per voter</Label>
                  <Input id="mv" type="number" min={1} value={f.maxVotesPerVoter} onChange={(e) => set("maxVotesPerVoter", e.target.value)} />
                  <p className={labelCls}>Applies per category when the event has categories.</p>
                </div>
                <div className="space-y-2">
                  <Label>Voter verification</Label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.requireEmail} onChange={(e) => set("requireEmail", e.target.checked)} /> Require email</label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.requirePhone} onChange={(e) => set("requirePhone", e.target.checked)} /> Require phone</label>
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="opens">Voting opens</Label>
                  <Input id="opens" type="datetime-local" value={f.votingOpensAt} onChange={(e) => set("votingOpensAt", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="closes">Voting closes</Label>
                  <Input id="closes" type="datetime-local" value={f.votingClosesAt} onChange={(e) => set("votingClosesAt", e.target.value)} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Who can vote</Label>
                  {([["PUBLIC", "Anyone with the link"], ["INVITE_ONLY", "Invited voters only"]] as const).map(([v, d]) => (
                    <label key={v} className="flex items-start gap-2 text-sm">
                      <input type="radio" name="access" className="mt-1" checked={f.access === v} onChange={() => set("access", v)} />
                      <span>{d}</span>
                    </label>
                  ))}
                </div>
                <div className="space-y-2">
                  <Label>Results visibility</Label>
                  {([["LIVE", "Live during voting"], ["AFTER_CLOSE", "After voting closes"], ["HIDDEN", "Hidden (organizer only)"]] as const).map(([v, d]) => (
                    <label key={v} className="flex items-start gap-2 text-sm">
                      <input type="radio" name="results" className="mt-1" checked={f.resultsVisibility === v} onChange={() => set("resultsVisibility", v)} />
                      <span>{d}</span>
                    </label>
                  ))}
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={f.isSecretBallot} onChange={(e) => set("isSecretBallot", e.target.checked)} />
                Secret ballot (voter identity is never shown with their choice)
              </label>
              <div className="space-y-1.5">
                <Label htmlFor="rules">Rules & terms</Label>
                <Textarea id="rules" value={f.rules} onChange={(e) => set("rules", e.target.value)} rows={3} placeholder="Voting rules shown to participants…" />
              </div>
            </>
          )}

          {step === 3 && (
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              {[
                ["Title", f.title], ["Category", f.eventCategory.toLowerCase()], ["Mode", f.mode === "PAID" ? `Paid · ${f.pricePerVote} ${f.currency}/vote` : "Free"],
                ["Access", f.access === "PUBLIC" ? "Public" : "Invite only"], ["Results", f.resultsVisibility.toLowerCase().replace("_", " ")],
                ["Max votes/voter", String(f.maxVotesPerVoter)], ["Secret ballot", f.isSecretBallot ? "Yes" : "No"],
                ["Opens", f.votingOpensAt ? new Date(f.votingOpensAt).toLocaleString() : "Immediately"],
                ["Closes", f.votingClosesAt ? new Date(f.votingClosesAt).toLocaleString() : "No deadline"],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg border p-3"><dt className={labelCls}>{k}</dt><dd className="mt-0.5 font-medium">{v}</dd></div>
              ))}
            </dl>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-between">
        <Button variant="outline" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0 || pending}>Back</Button>
        {step < STEPS.length - 1 ? (
          <Button onClick={() => setStep((s) => s + 1)} disabled={!canNext}>Next</Button>
        ) : (
          <Button onClick={submit} disabled={pending}>{pending ? "Saving…" : eventId ? "Save changes" : "Save as draft"}</Button>
        )}
      </div>
      {!eventId && <p className="text-xs text-muted-foreground">The event stays a draft until you publish it from the event page.</p>}
    </div>
  );
}
