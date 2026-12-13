"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ZoomIn } from "lucide-react";
import { ImageModal } from "@/components/voting/image-modal";
import { submitFreeVote, startVotePayment, checkVotePayment } from "@/app/vote/[slug]/actions";
import { formatMoney } from "@/lib/utilities/format";

type Candidate = { id: string; name: string; tagline: string | null; photoUrl: string | null; bio: string | null; categoryId: string | null; categoryName: string | null };
type Category = { id: string; name: string };
type Provider = { id: string; label: string; configured: boolean };

const inputCls = "h-11 rounded-lg border bg-transparent px-3 text-sm";

export function VotePanel({
  eventSlug, mode, pricePerVote, currency, minVotes, maxVotes, maxVotesPerVoter,
  requireEmail, requirePhone, access, inviteToken, accepting, closesAt, candidates, categories,
  providers, resumePaymentId, paymentFailed,
}: {
  eventSlug: string; mode: "FREE" | "PAID"; pricePerVote: number | null; currency: string;
  minVotes: number; maxVotes: number | null; maxVotesPerVoter: number;
  requireEmail: boolean; requirePhone: boolean; access: "PUBLIC" | "INVITE_ONLY";
  inviteToken: string | null; accepting: boolean; closesAt: string | null;
  candidates: Candidate[]; categories: Category[];
  providers: Provider[]; resumePaymentId?: string | null; paymentFailed?: boolean;
}) {
  const configured = providers.filter((p) => p.configured);
  const [selected, setSelected] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [quantity, setQuantity] = useState(String(minVotes));
  const [method, setMethod] = useState(configured[0]?.id ?? "QUATAPAY");
  const [done, setDone] = useState<null | "free" | "paid">(null);
  const [paymentMsg, setPaymentMsg] = useState("");
  const [pending, start] = useTransition();
  const [polling, setPolling] = useState(Boolean(resumePaymentId));
  const [modalImage, setModalImage] = useState<{ url: string; name: string } | null>(null);

  const qty = Math.max(minVotes, Math.floor(Number(quantity) || minVotes));
  const total = pricePerVote != null ? qty * pricePerVote : 0;
  const grouped = useMemo(() => {
    const map = new Map<string, Candidate[]>();
    for (const c of candidates) {
      const key = c.categoryId ?? "__none";
      map.set(key, [...(map.get(key) ?? []), c]);
    }
    return map;
  }, [candidates]);

  const [paymentId, setPaymentId] = useState<string | null>(resumePaymentId ?? null);

  useEffect(() => {
    if (!paymentId) return;
    let tries = 0;
    let stopped = false;
    const t = setInterval(async () => {
      tries++;
      const r = await checkVotePayment(paymentId);
      if (stopped) return;
      if (r.ok && r.status === "SUCCEEDED") {
        stopped = true; clearInterval(t); setPolling(false); setDone("paid"); toast.success("Payment confirmed — your votes have been counted!");
      } else if (!r.ok || tries > 24) {
        stopped = true; clearInterval(t); setPolling(false);
        if (!r.ok) toast.error(r.error ?? "Payment check failed");
      }
    }, 5000);
    return () => { stopped = true; clearInterval(t); };
  }, [paymentId]);

  const submitFree = () =>
    start(async () => {
      const r = await submitFreeVote({ eventSlug, candidateId: selected, voterEmail: email, voterPhone: phone, invitationToken: inviteToken ?? "" });
      if (!r.ok) { toast.error(r.error); return; }
      setDone("free");
    });

  const submitPaid = () =>
    start(async () => {
      const r = await startVotePayment({ eventSlug, candidateId: selected, quantity: qty, payerPhone: phone, payerEmail: email, method, invitationToken: inviteToken ?? "" });
      if (!r.ok) { toast.error(r.error); return; }
      setPaymentId(r.paymentId);
      setPaymentMsg(r.message);
      if (r.checkoutUrl) {
        window.location.assign(r.checkoutUrl);
        return;
      }
      setPolling(true);
      toast.info(r.message || "Check your phone to approve the payment.");
    });

  if (done) {
    return (
      <div className="rounded-2xl border bg-card p-8 text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-full bg-emerald-500/15 text-emerald-600">
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 6 9 17l-5-5" /></svg>
        </div>
        <h3 className="mt-3 text-lg font-semibold">{done === "free" ? "Vote recorded" : "Votes credited"}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{done === "free" ? "Thank you for participating." : "Your payment was confirmed and votes were added to the count."}</p>
      </div>
    );
  }

  if (!accepting) {
    return <p className="rounded-2xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">Voting is not currently open for this event.</p>;
  }

  return (
    <div className="space-y-5 rounded-2xl border bg-card p-5">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Cast your vote</h3>
        {closesAt && <Badge variant="outline">Closes {new Date(closesAt).toLocaleString()}</Badge>}
      </div>

      {access === "INVITE_ONLY" && !inviteToken && (
        <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400">This is a private vote — open your personal invitation link to participate.</p>
      )}

      <div className="space-y-4">
        {categories.map((cat) => {
          const list = grouped.get(cat.id) ?? [];
          if (list.length === 0) return null;
          return (
            <div key={cat.id}>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{cat.name}</div>
              <div className="grid gap-2 sm:grid-cols-2">
                {list.map((c) => (
                  <button key={c.id} type="button" onClick={() => setSelected(c.id)}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${selected === c.id ? "border-brand bg-brand/5 ring-1 ring-brand" : "hover:bg-muted/50"}`}>
                    <div className="relative">
                      {c.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img 
                          src={c.photoUrl} 
                          alt="" 
                          className="size-11 rounded-full object-cover cursor-pointer hover:opacity-80 transition-opacity"
                          onClick={(e) => { e.stopPropagation(); setModalImage({ url: c.photoUrl!, name: c.name }); }}
                          onTouchEnd={(e) => { e.stopPropagation(); setModalImage({ url: c.photoUrl!, name: c.name }); }}
                        />
                      ) : <div className="grid size-11 place-items-center rounded-full bg-muted text-sm font-semibold">{c.name.slice(0, 1)}</div>}
                      {c.photoUrl && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setModalImage({ url: c.photoUrl!, name: c.name }); }}
                          onTouchEnd={(e) => { e.stopPropagation(); setModalImage({ url: c.photoUrl!, name: c.name }); }}
                          className="absolute -bottom-1 -right-1 rounded-full bg-background p-1 shadow-sm hover:bg-muted"
                        >
                          <ZoomIn className="size-3" />
                        </button>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{c.name}</div>
                      {c.tagline && <div className="truncate text-xs text-muted-foreground">{c.tagline}</div>}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        {!categories.length && candidates.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2">
            {candidates.map((c) => (
              <button key={c.id} type="button" onClick={() => setSelected(c.id)}
                className={`flex items-center gap-3 rounded-xl border p-3 text-left ${selected === c.id ? "border-brand bg-brand/5" : "hover:bg-muted/50"}`}>
                <div className="relative">
                  {c.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img 
                      src={c.photoUrl} 
                      alt="" 
                      className="size-11 rounded-full object-cover cursor-pointer hover:opacity-80 transition-opacity"
                      onClick={(e) => { e.stopPropagation(); setModalImage({ url: c.photoUrl!, name: c.name }); }}
                      onTouchEnd={(e) => { e.stopPropagation(); setModalImage({ url: c.photoUrl!, name: c.name }); }}
                    />
                  ) : <div className="grid size-11 place-items-center rounded-full bg-muted text-sm font-semibold">{c.name.slice(0, 1)}</div>}
                  {c.photoUrl && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setModalImage({ url: c.photoUrl!, name: c.name }); }}
                      onTouchEnd={(e) => { e.stopPropagation(); setModalImage({ url: c.photoUrl!, name: c.name }); }}
                      className="absolute -bottom-1 -right-1 rounded-full bg-background p-1 shadow-sm hover:bg-muted"
                    >
                      <ZoomIn className="size-3" />
                    </button>
                  )}
                </div>
                <div className="min-w-0"><div className="truncate text-sm font-medium">{c.name}</div></div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {(requireEmail || mode === "PAID") && (
          <div className="space-y-1"><Label>Email</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={inputCls} /></div>
        )}
        <div className="space-y-1"><Label>Phone{requirePhone || mode === "PAID" ? "" : " (optional)"}</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="2376XXXXXXXX" className={inputCls} /></div>
      </div>

      {mode === "PAID" && (
        <div className="grid gap-3 rounded-xl border bg-muted/30 p-4 sm:grid-cols-3">
          <div className="space-y-1">
            <Label>Votes</Label>
            <Input type="number" min={minVotes} max={maxVotes ?? undefined} value={quantity} onChange={(e) => setQuantity(e.target.value)} className={inputCls} />
            <p className="text-xs text-muted-foreground">min {minVotes}{maxVotes ? ` · max ${maxVotes}` : ""} · max {maxVotesPerVoter}/voter</p>
          </div>
          <div className="space-y-1">
            <Label>Payment method</Label>
            <select className={`${inputCls} w-full`} value={method} onChange={(e) => setMethod(e.target.value)}>
              {configured.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <Label>Total</Label>
            <div className="flex h-11 items-center rounded-lg border bg-background px-3 text-sm font-semibold">{formatMoney(total, currency)}</div>
            <p className="text-xs text-muted-foreground">{pricePerVote != null && `${formatMoney(pricePerVote, currency)} × ${qty}`}</p>
          </div>
        </div>
      )}

      {paymentFailed && <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400">The payment was not completed. You can try again below.</p>}
      {polling && <p className="rounded-lg bg-blue-500/10 px-3 py-2 text-sm text-blue-700 dark:text-blue-400">{paymentMsg || "Checking your payment…"} Waiting for confirmation…</p>}

      <Button className="h-12 w-full text-base" disabled={!selected || pending || polling || (access === "INVITE_ONLY" && !inviteToken)}
        onClick={mode === "FREE" ? submitFree : submitPaid}>
        {pending ? "Processing…" : polling ? "Waiting for payment…" : mode === "FREE" ? "Vote now" : `Pay ${formatMoney(total, currency)} & vote`}
      </Button>
      <p className="text-center text-xs text-muted-foreground">One vote per participant{maxVotesPerVoter > 1 ? ` (up to ${maxVotesPerVoter})` : ""}. Votes are final once submitted.</p>
      
      <ImageModal
        imageUrl={modalImage?.url ?? null}
        name={modalImage?.name ?? ""}
        isOpen={modalImage !== null}
        onClose={() => setModalImage(null)}
      />
    </div>
  );
}
