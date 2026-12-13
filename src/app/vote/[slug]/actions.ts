"use server";

import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth/session";
import { fail, firstIssue, UserError, type ActionResult } from "@/lib/actions";
import { freeVoteSchema, paidVoteSchema } from "@/lib/validation/voting";
import { castFreeVote } from "@/lib/services/voting-votes";
import { initiateVotePayment, refreshVotingPayment } from "@/lib/services/voting-payments";

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined;
}

/** Public action: cast one free vote. No tenant context — the event slug is the capability. */
export async function submitFreeVote(input: unknown): Promise<ActionResult> {
  try {
    const p = freeVoteSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    const user = await getCurrentUser();
    await castFreeVote({
      eventSlug: d.eventSlug, candidateId: d.candidateId,
      voterEmail: d.voterEmail || undefined, voterPhone: d.voterPhone || undefined,
      invitationToken: d.invitationToken || undefined,
      userId: user?.id ?? null, clientIp: await clientIp(),
    });
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

/** Public action: start a paid vote purchase. Returns provider message; never credits votes. */
export async function startVotePayment(input: unknown): Promise<ActionResult<{ paymentId: string; message: string; checkoutUrl?: string }>> {
  try {
    const p = paidVoteSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    const user = await getCurrentUser();
    const res = await initiateVotePayment({
      eventSlug: d.eventSlug, candidateId: d.candidateId, quantity: d.quantity,
      method: d.method, payerPhone: d.payerPhone, payerEmail: d.payerEmail || undefined,
      userId: user?.id ?? null, clientIp: await clientIp(),
    });
    return { ok: true, paymentId: res.paymentId, message: res.message, checkoutUrl: res.checkoutUrl };
  } catch (err) {
    return fail(err);
  }
}

/** Public action: poll payment status. Verifies with the provider server-side. */
export async function checkVotePayment(paymentId: string): Promise<ActionResult<{ status: string }>> {
  try {
    if (typeof paymentId !== "string" || paymentId.length > 60) return { ok: false, error: "Invalid payment" };
    const r = await refreshVotingPayment(paymentId);
    if (r.status === "FAILED" || r.status === "EXPIRED") {
      return { ok: false, error: r.reason ? `Payment ${r.status.toLowerCase()}: ${r.reason}` : `Payment ${r.status.toLowerCase()}.` };
    }
    return { ok: true, status: r.status };
  } catch (err) {
    if (err instanceof UserError) return { ok: false, error: err.message };
    return fail(err);
  }
}
