import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { getProvider } from "@/lib/payments";
import type { ProviderId } from "@/lib/payments/types";
import { logAudit } from "@/lib/services/audit";
import { notifyPermission } from "@/lib/services/notifications";
import { rateLimit } from "@/lib/services/rate-limit";
import { UserError } from "@/lib/actions";
import { ensureWallet, postWalletEntry } from "@/lib/services/wallet";
import {
  computeVoteTotals, eventAcceptsVotes, getOrgVotingLimits, getVotingSettings,
  nextVotePaymentRef,
} from "@/lib/services/voting";

async function findOrCreateVoter(
  tx: Prisma.TransactionClient,
  eventId: string,
  organizationId: string,
  d: { email?: string; phone?: string; userId?: string | null },
) {
  const email = d.email?.toLowerCase() || null;
  const phone = d.phone?.replace(/[^\d+]/g, "") || null;
  if (email) {
    const existing = await tx.voter.findUnique({ where: { eventId_email: { eventId, email } } });
    if (existing) return existing;
  }
  if (phone) {
    const existing = await tx.voter.findUnique({ where: { eventId_phone: { eventId, phone } } });
    if (existing) return existing;
  }
  if (d.userId) {
    const existing = await tx.voter.findFirst({ where: { eventId, userId: d.userId } });
    if (existing) return existing;
  }
  return tx.voter.create({
    data: { organizationId, eventId, userId: d.userId ?? null, email, phone, token: crypto.randomUUID() },
  });
}

export type InitiateVoteInput = {
  eventSlug: string;
  candidateId: string;
  quantity: number;
  method: ProviderId;
  payerPhone: string;
  payerEmail?: string;
  userId?: string | null;
  clientIp?: string;
};

/** Creates a PENDING VotingPayment and asks the provider to charge the voter. */
export async function initiateVotePayment(input: InitiateVoteInput) {
  const event = await db.votingEvent.findUnique({
    where: { slug: input.eventSlug },
    include: { organization: { select: { id: true, name: true, status: true } } },
  });
  if (!event || event.deletedAt || event.status === "SUSPENDED") throw new UserError("This voting event is not available.");
  if (event.organization.status === "SUSPENDED") throw new UserError("This organizer is unavailable.");
  if (!eventAcceptsVotes(event)) throw new UserError("Voting is not open for this event.");
  if (event.mode !== "PAID" || !event.pricePerVote) throw new UserError("This event does not accept paid votes.");

  const limits = await getOrgVotingLimits(event.organizationId);
  if (!limits.allowPaidVoting) throw new UserError("Paid voting is not enabled on this organizer's plan.");

  const provider = getProvider(input.method);
  if (!provider || !provider.isConfigured()) {
    throw new UserError(provider ? `${provider.label} is not available. ${provider.setupHint}` : "Unknown payment method.");
  }

  const phoneKey = input.payerPhone.replace(/\D/g, "");
  if (!rateLimit(`vote-pay:${event.id}:${phoneKey}`, 5, 10 * 60_000)) {
    throw new UserError("Too many payment attempts. Wait a few minutes.");
  }

  const settings = await getVotingSettings();
  const qty = Math.floor(input.quantity);
  if (qty < event.minVotes || (event.maxVotes !== null && qty > event.maxVotes)) {
    throw new UserError(`Quantity must be between ${event.minVotes} and ${event.maxVotes ?? "unlimited"}.`);
  }

  const candidate = await db.candidate.findFirst({
    where: { id: input.candidateId, eventId: event.id, isActive: true },
    select: { id: true, name: true, categoryId: true },
  });
  if (!candidate) throw new UserError("Candidate not found.");

  const gross = new Prisma.Decimal(event.pricePerVote.toString()).times(qty).toDecimalPlaces(2);
  const { commissionAmount, organizerAmount } = computeVoteTotals(gross, settings.commissionPercent);

  const payment = await db.$transaction(async (tx) => {
    const voter = await findOrCreateVoter(tx, event.id, event.organizationId, {
      email: input.payerEmail, phone: input.payerPhone, userId: input.userId,
    });
    const count = await tx.votingPayment.count({ where: { organizationId: event.organizationId } });
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await tx.votingPayment.create({
          data: {
            organizationId: event.organizationId, eventId: event.id, voterId: voter.id, candidateId: candidate.id,
            reference: nextVotePaymentRef(count, attempt),
            amount: gross, currency: event.currency, votesQuantity: qty,
            pricePerVote: event.pricePerVote!, commissionPercent: new Prisma.Decimal(settings.commissionPercent),
            commissionAmount, processingFee: new Prisma.Decimal(0), organizerAmount,
            provider: provider.id, payerPhone: input.payerPhone, payerEmail: input.payerEmail?.toLowerCase() || null,
            expiresAt: new Date(Date.now() + 30 * 60_000),
          },
        });
      } catch (err) {
        if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") || attempt === 2) throw err;
      }
    }
    throw new UserError("Could not create the payment. Try again.");
  });

  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
  const https = base.startsWith("https://") ? base : null;
  const webhookPath = provider.id === "MTN_MOMO" ? "mtn-momo" : provider.id === "QUATAPAY" ? "quatapay" : null;
  const hosted = provider.id === "QUATAPAY" && https;
  let res;
  try {
    res = await provider.initiate({
      amount: payment.amount.toDecimalPlaces(0).toString(), currency: payment.currency, reference: payment.reference,
      description: `${qty} vote(s) for ${candidate.name} - ${event.title}`.slice(0, 160),
      payerPhone: input.payerPhone,
      callbackUrl: https && webhookPath ? `${https}/api/webhooks/payments/${webhookPath}` : undefined,
      ...(hosted ? {
        returnUrl: `${https}/vote/${event.slug}?payment=${payment.reference}`,
        cancelUrl: `${https}/vote/${event.slug}?payment=${payment.reference}&failed=1`,
        failureUrl: `${https}/vote/${event.slug}?payment=${payment.reference}&failed=1`,
        expiresInMinutes: 30,
      } : {}),
    });
  } catch (err) {
    await db.votingPayment.update({ where: { id: payment.id }, data: { status: "FAILED", failureReason: "initiate_failed" } });
    throw err;
  }
  await db.votingPayment.update({ where: { id: payment.id }, data: { providerRef: res.providerRef } });
  await logAudit({
    organizationId: event.organizationId, action: "voting.payment_started", entity: "VotingPayment", entityId: payment.id,
    metadata: { event: event.slug, candidate: candidate.id, quantity: qty, provider: provider.id, ip: input.clientIp ?? null },
  });
  return { paymentId: payment.id, reference: payment.reference, providerRef: res.providerRef, message: res.message, checkoutUrl: res.checkoutUrl };
}

/**
 * Marks a PENDING payment SUCCEEDED exactly once (guarded by updateMany), credits
 * the votes and posts the organizer wallet ledger entry — all in one transaction.
 * Safe to call repeatedly from polling, webhooks and admin retries.
 */
export async function settleVotingPayment(paymentId: string, source: string) {
  const outcome = await db.$transaction(async (tx) => {
    // EXPIRED is allowed: providers like QuataPay can confirm a payment after our local expiry.
    const claimed = await tx.votingPayment.updateMany({
      where: { id: paymentId, status: { in: ["PENDING", "EXPIRED"] } },
      data: { status: "SUCCEEDED", paidAt: new Date() },
    });
    if (claimed.count === 0) {
      const existing = await tx.votingPayment.findUnique({ where: { id: paymentId }, select: { status: true } });
      return { settled: false as const, status: existing?.status ?? null };
    }
    const p = await tx.votingPayment.findUniqueOrThrow({ where: { id: paymentId } });
    if (!p.voterId || !p.candidateId) throw new UserError("Payment is missing its ballot details.");

    const candidate = await tx.candidate.findFirst({
      where: { id: p.candidateId, eventId: p.eventId },
      select: { id: true, categoryId: true },
    });
    if (!candidate) throw new UserError("The candidate for this payment no longer exists.");

    const { payoutHoldingDays } = await getVotingSettings();
    const available = payoutHoldingDays <= 0;

    const wallet = await ensureWallet(tx, p.organizationId, p.currency);
    await postWalletEntry(tx, {
      organizationId: p.organizationId, walletId: wallet.id, type: "VOTE_CREDIT",
      amount: p.organizerAmount, currency: p.currency, available,
      reference: p.reference, paymentId: p.id,
      memo: `${p.votesQuantity} paid vote(s) - ${p.reference}`,
    });

    await tx.vote.create({
      data: {
        organizationId: p.organizationId, eventId: p.eventId, voterId: p.voterId,
        candidateId: candidate.id, categoryId: candidate.categoryId, quantity: p.votesQuantity,
        source: "PAID", paymentId: p.id, idempotencyKey: `pay:${p.id}`,
      },
    });

    await tx.auditLog.create({
      data: {
        organizationId: p.organizationId, action: "voting.payment_settled", entity: "VotingPayment", entityId: p.id,
        metadata: { reference: p.reference, gross: p.amount.toString(), commission: p.commissionAmount.toString(), organizer: p.organizerAmount.toString(), source },
      },
    });
    return { settled: true as const, payment: p };
  });

  if (outcome.settled && outcome.payment) {
    await notifyPermission(outcome.payment.organizationId, "voting:finance", {
      title: "Vote payment received",
      body: `${outcome.payment.votesQuantity} paid vote(s) settled (${outcome.payment.reference}).`,
      href: "/voting/finance",
    });
  }
  return outcome;
}

/** Asks the provider for the latest status and settles/fails the payment accordingly. */
export async function refreshVotingPayment(paymentId: string): Promise<{ status: string; reason?: string }> {
  const p = await db.votingPayment.findUnique({ where: { id: paymentId } });
  if (!p) throw new UserError("Payment not found.");
  if (p.status === "SUCCEEDED") return { status: "SUCCEEDED" };
  if (p.status === "FAILED" || p.status === "REFUNDED") return { status: p.status };

  const provider = getProvider(p.provider);
  if (!provider || !p.providerRef) {
    if (p.status === "PENDING" && p.expiresAt && p.expiresAt.getTime() < Date.now()) {
      await db.votingPayment.updateMany({ where: { id: p.id, status: "PENDING" }, data: { status: "EXPIRED" } });
      return { status: "EXPIRED" };
    }
    return { status: p.status };
  }

  // EXPIRED payments are still verified: the provider may have confirmed a late payment.
  const res = await provider.verify(p.providerRef);
  if (res.status === "SUCCEEDED") {
    const r = await settleVotingPayment(p.id, `provider:${provider.id}`);
    return { status: r.settled ? "SUCCEEDED" : (r.status ?? "PENDING") };
  }
  if (res.status === "FAILED") {
    await db.votingPayment.updateMany({
      where: { id: p.id, status: { in: ["PENDING", "EXPIRED"] } },
      data: { status: "FAILED", failureReason: res.reason ?? "provider_failed" },
    });
    return { status: "FAILED", reason: res.reason };
  }
  if (p.status === "EXPIRED" || (p.expiresAt && p.expiresAt.getTime() < Date.now())) {
    await db.votingPayment.updateMany({ where: { id: p.id, status: "PENDING" }, data: { status: "EXPIRED" } });
    return { status: "EXPIRED" };
  }
  return { status: "PENDING" };
}

/** Resolves payments by external reference (used by unsigned webhooks). */
export async function refreshVotingPaymentsByReference(reference: string) {
  const payments = await db.votingPayment.findMany({
    where: { reference, status: "PENDING", providerRef: { not: null } },
    select: { id: true },
    take: 5,
  });
  for (const p of payments) {
    try { await refreshVotingPayment(p.id); } catch (err) { console.error("voting payment verify failed", err); }
  }
  return payments.length;
}
