"use server";

import { revalidatePath } from "next/cache";
import { requirePlatformAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/services/audit";
import { fail, firstIssue, UserError, type ActionResult } from "@/lib/actions";
import { z } from "zod";
import { votingSettingsSchema } from "@/lib/validation/voting";
import { VOTING_SETTINGS_KEY } from "@/lib/services/voting";
import { postWalletEntry } from "@/lib/services/wallet";
import { Prisma } from "@/generated/prisma/client";

export async function adminSetEventStatus(eventId: string, suspended: boolean): Promise<ActionResult> {
  try {
    const admin = await requirePlatformAdmin();
    const event = await db.votingEvent.findUnique({ where: { id: eventId }, select: { id: true, status: true, organizationId: true } });
    if (!event) return { ok: false, error: "Event not found" };
    if (suspended) {
      if (event.status === "SUSPENDED") return { ok: false, error: "Already suspended" };
      await db.votingEvent.update({ where: { id: eventId }, data: { status: "SUSPENDED" } });
    } else {
      if (event.status !== "SUSPENDED") return { ok: false, error: "Event is not suspended" };
      await db.votingEvent.update({ where: { id: eventId }, data: { status: "PUBLISHED" } });
    }
    await logAudit({
      organizationId: event.organizationId, userId: admin.id,
      action: suspended ? "admin.voting_event_suspended" : "admin.voting_event_restored",
      entity: "VotingEvent", entityId: eventId,
    });
    revalidatePath("/admin/voting/events");
    revalidatePath("/admin/voting");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function adminUpdatePayout(payoutId: string, action: "APPROVED" | "REJECTED" | "PAID", reference?: string): Promise<ActionResult> {
  try {
    const admin = await requirePlatformAdmin();
    const payout = await db.payoutRequest.findUnique({ where: { id: payoutId }, include: { organization: { select: { currency: true } } } });
    if (!payout) return { ok: false, error: "Payout not found" };

    if (action === "REJECTED") {
      if (payout.status !== "PENDING" && payout.status !== "APPROVED") return { ok: false, error: "Only pending or approved payouts can be rejected." };
      await db.$transaction(async (tx) => {
        await tx.payoutRequest.update({
          where: { id: payoutId },
          data: { status: "REJECTED", processedById: admin.id, processedAt: new Date(), note: reference ?? null },
        });
        const wallet = await tx.organizerWallet.findUnique({ where: { organizationId: payout.organizationId } });
        if (wallet) {
          await postWalletEntry(tx, {
            organizationId: payout.organizationId, walletId: wallet.id, type: "PAYOUT_REVERSAL",
            amount: payout.amount, currency: payout.currency, available: true, payoutId: payout.id,
            memo: `Payout ${payoutId.slice(-6)} rejected`, createdById: admin.id,
          });
        }
      });
    } else if (action === "APPROVED") {
      if (payout.status !== "PENDING") return { ok: false, error: "Only pending payouts can be approved." };
      await db.payoutRequest.update({ where: { id: payoutId }, data: { status: "APPROVED", processedById: admin.id, processedAt: new Date() } });
    } else {
      if (payout.status === "PAID" || payout.status === "REJECTED" || payout.status === "CANCELLED") {
        return { ok: false, error: "Payout is already finalized." };
      }
      await db.payoutRequest.update({
        where: { id: payoutId },
        data: { status: "PAID", processedById: admin.id, processedAt: new Date(), reference: reference?.trim() || null },
      });
    }

    await logAudit({
      userId: admin.id, action: `admin.voting_payout_${action.toLowerCase()}`, entity: "PayoutRequest", entityId: payoutId,
      metadata: { organizationId: payout.organizationId, amount: payout.amount.toString(), reference: reference ?? null },
    });
    revalidatePath("/admin/voting/payouts");
    revalidatePath("/admin/voting");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function adminRefundPayment(paymentId: string, reason?: string): Promise<ActionResult> {
  try {
    const admin = await requirePlatformAdmin();
    const payment = await db.votingPayment.findUnique({ where: { id: paymentId } });
    if (!payment) return { ok: false, error: "Payment not found" };
    if (payment.status !== "SUCCEEDED") return { ok: false, error: "Only succeeded payments can be refunded." };

    await db.$transaction(async (tx) => {
      const claimed = await tx.votingPayment.updateMany({
        where: { id: paymentId, status: "SUCCEEDED" },
        data: { status: "REFUNDED", failureReason: reason ?? "admin_refund" },
      });
      if (claimed.count === 0) throw new UserError("Payment was already refunded.");

      // Reverse the organizer credit and remove the votes.
      const wallet = await tx.organizerWallet.findUnique({ where: { organizationId: payment.organizationId } });
      if (wallet) {
        await postWalletEntry(tx, {
          organizationId: payment.organizationId, walletId: wallet.id, type: "REFUND_DEBIT",
          amount: payment.organizerAmount.neg(), currency: payment.currency, available: true,
          paymentId: payment.id, memo: `Refund ${payment.reference}`, createdById: admin.id,
        });
      }
      await tx.vote.deleteMany({ where: { paymentId: payment.id } });
      await tx.auditLog.create({
        data: {
          organizationId: payment.organizationId, userId: admin.id, action: "admin.voting_payment_refunded",
          entity: "VotingPayment", entityId: payment.id,
          metadata: { reference: payment.reference, reason: reason ?? null },
        },
      });
    });
    revalidatePath("/admin/voting/transactions");
    revalidatePath("/admin/voting");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

const planVotingSchema = z.object({
  planId: z.string().min(1).max(40),
  maxActiveEvents: z.union([z.literal(""), z.coerce.number().int().min(1).max(100000)]),
  maxCandidatesPerEvent: z.union([z.literal(""), z.coerce.number().int().min(1).max(1000000)]),
  allowPaidVoting: z.boolean(),
});

/** Merges voting limits into SubscriptionPlan.features.voting without touching other feature keys. */
export async function adminUpdatePlanVotingLimits(input: unknown): Promise<ActionResult> {
  try {
    const admin = await requirePlatformAdmin();
    const p = planVotingSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;

    const plan = await db.subscriptionPlan.findUnique({ where: { id: d.planId } });
    if (!plan) return { ok: false, error: "Plan not found" };

    const features = { ...((plan.features ?? {}) as Record<string, unknown>) };
    features.voting = {
      maxActiveEvents: d.maxActiveEvents === "" ? null : d.maxActiveEvents,
      maxCandidatesPerEvent: d.maxCandidatesPerEvent === "" ? null : d.maxCandidatesPerEvent,
      allowPaidVoting: d.allowPaidVoting,
    };
    await db.subscriptionPlan.update({
      where: { id: plan.id },
      data: { features: features as Prisma.InputJsonValue },
    });
    await logAudit({ userId: admin.id, action: "admin.voting_plan_limits", entity: "SubscriptionPlan", entityId: plan.id, metadata: { plan: plan.code } });
    revalidatePath("/admin/voting/settings");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function adminUpdateVotingSettings(input: unknown): Promise<ActionResult> {
  try {
    const admin = await requirePlatformAdmin();
    const p = votingSettingsSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    if (d.maxPricePerVote < d.minPricePerVote) return { ok: false, error: "Max price must be at least the min price." };
    const currencies = d.supportedCurrencies.split(",").map((c) => c.trim().toUpperCase()).filter((c) => /^[A-Z]{3}$/.test(c));
    if (currencies.length === 0) return { ok: false, error: "Enter at least one valid 3-letter currency code." };

    const value = {
      commissionPercent: d.commissionPercent,
      minPricePerVote: d.minPricePerVote,
      maxPricePerVote: d.maxPricePerVote,
      supportedCurrencies: currencies,
      payoutHoldingDays: d.payoutHoldingDays,
      maxActiveEventsDefault: d.maxActiveEventsDefault,
      maxCandidatesDefault: d.maxCandidatesDefault,
      paidVotingEnabledDefault: d.paidVotingEnabledDefault,
    };
    await db.platformSetting.upsert({
      where: { key: VOTING_SETTINGS_KEY },
      update: { value: value as unknown as Prisma.InputJsonValue, updatedById: admin.id },
      create: { key: VOTING_SETTINGS_KEY, value: value as unknown as Prisma.InputJsonValue, updatedById: admin.id },
    });
    await logAudit({
      userId: admin.id, action: "admin.voting_settings_updated", entity: "PlatformSetting", entityId: VOTING_SETTINGS_KEY,
      metadata: {
        commissionPercent: value.commissionPercent, minPricePerVote: value.minPricePerVote, maxPricePerVote: value.maxPricePerVote,
        supportedCurrencies: currencies.join(","), payoutHoldingDays: value.payoutHoldingDays,
        maxActiveEventsDefault: value.maxActiveEventsDefault, maxCandidatesDefault: value.maxCandidatesDefault,
        paidVotingEnabledDefault: value.paidVotingEnabledDefault,
      },
    });
    revalidatePath("/admin/voting/settings");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}
