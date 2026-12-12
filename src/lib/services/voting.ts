import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { slugify } from "@/lib/utilities/format";
import { isSubscriptionUsable, LimitError } from "@/lib/services/limits";

export const VOTING_SETTINGS_KEY = "voting";

export type VotingPlatformSettings = {
  commissionPercent: number;
  minPricePerVote: number;
  maxPricePerVote: number;
  supportedCurrencies: string[];
  payoutHoldingDays: number;
  maxActiveEventsDefault: number;
  maxCandidatesDefault: number;
  paidVotingEnabledDefault: boolean;
};

export const DEFAULT_VOTING_SETTINGS: VotingPlatformSettings = {
  commissionPercent: 10,
  minPricePerVote: 0,
  maxPricePerVote: 10_000_000,
  supportedCurrencies: ["XAF", "EUR", "USD"],
  payoutHoldingDays: 7,
  maxActiveEventsDefault: 3,
  maxCandidatesDefault: 50,
  paidVotingEnabledDefault: true,
};

export async function getVotingSettings(): Promise<VotingPlatformSettings> {
  const row = await db.platformSetting.findUnique({ where: { key: VOTING_SETTINGS_KEY } });
  const v = (row?.value ?? {}) as Partial<VotingPlatformSettings>;
  return {
    commissionPercent: typeof v.commissionPercent === "number" ? v.commissionPercent : DEFAULT_VOTING_SETTINGS.commissionPercent,
    minPricePerVote: typeof v.minPricePerVote === "number" ? v.minPricePerVote : DEFAULT_VOTING_SETTINGS.minPricePerVote,
    maxPricePerVote: typeof v.maxPricePerVote === "number" ? v.maxPricePerVote : DEFAULT_VOTING_SETTINGS.maxPricePerVote,
    supportedCurrencies: Array.isArray(v.supportedCurrencies) && v.supportedCurrencies.length ? v.supportedCurrencies : DEFAULT_VOTING_SETTINGS.supportedCurrencies,
    payoutHoldingDays: typeof v.payoutHoldingDays === "number" ? v.payoutHoldingDays : DEFAULT_VOTING_SETTINGS.payoutHoldingDays,
    maxActiveEventsDefault: typeof v.maxActiveEventsDefault === "number" ? v.maxActiveEventsDefault : DEFAULT_VOTING_SETTINGS.maxActiveEventsDefault,
    maxCandidatesDefault: typeof v.maxCandidatesDefault === "number" ? v.maxCandidatesDefault : DEFAULT_VOTING_SETTINGS.maxCandidatesDefault,
    paidVotingEnabledDefault: typeof v.paidVotingEnabledDefault === "boolean" ? v.paidVotingEnabledDefault : DEFAULT_VOTING_SETTINGS.paidVotingEnabledDefault,
  };
}

/** Gross → commission → organizer share. All Decimal math; commission rate is a snapshot input. */
export function computeVoteTotals(gross: Prisma.Decimal, commissionPercent: number, processingFee = new Prisma.Decimal(0)) {
  const commissionAmount = gross.times(commissionPercent).div(100).toDecimalPlaces(2);
  const organizerAmount = gross.minus(commissionAmount).minus(processingFee).toDecimalPlaces(2);
  return { commissionAmount, organizerAmount };
}

export type VotingPlanLimits = {
  maxActiveEvents: number | null;
  maxCandidatesPerEvent: number | null;
  allowPaidVoting: boolean;
};

/** Voting limits live in SubscriptionPlan.features.voting; absent = platform defaults (unlimited-ish). */
export function votingLimitsFromFeatures(features: unknown, defaults: VotingPlatformSettings): VotingPlanLimits {
  const f = (features as { voting?: Record<string, unknown> } | null)?.voting ?? {};
  // Explicit null in features means "unlimited"; absent keys fall back to platform defaults.
  const num = (k: string, d: number | null) => (k in f ? (typeof f[k] === "number" ? (f[k] as number) : null) : d);
  return {
    maxActiveEvents: num("maxActiveEvents", defaults.maxActiveEventsDefault),
    maxCandidatesPerEvent: num("maxCandidatesPerEvent", defaults.maxCandidatesDefault),
    allowPaidVoting: typeof f.allowPaidVoting === "boolean" ? f.allowPaidVoting : defaults.paidVotingEnabledDefault,
  };
}

export async function getOrgVotingLimits(organizationId: string): Promise<VotingPlanLimits> {
  const settings = await getVotingSettings();
  const sub = await db.subscription.findUnique({ where: { organizationId }, include: { plan: true } });
  if (!sub || !isSubscriptionUsable(sub.status, sub.trialEndsAt)) {
    throw new LimitError("Your subscription has expired. Upgrade your plan to run voting events.");
  }
  return votingLimitsFromFeatures(sub.plan.features, settings);
}

/** Guards event creation against the org's plan limits. */
export async function assertCanCreateEvent(organizationId: string) {
  const limits = await getOrgVotingLimits(organizationId);
  if (limits.maxActiveEvents !== null) {
    const active = await db.votingEvent.count({
      where: { organizationId, deletedAt: null, status: { in: ["PUBLISHED", "PAUSED"] } },
    });
    if (active >= limits.maxActiveEvents) {
      throw new LimitError(`Your plan allows ${limits.maxActiveEvents} active voting event(s). Close or archive one first.`);
    }
  }
}

/** Guards candidate creation against per-event plan limits. */
export async function assertCanAddCandidate(organizationId: string, eventId: string) {
  const limits = await getOrgVotingLimits(organizationId);
  if (limits.maxCandidatesPerEvent !== null) {
    const count = await db.candidate.count({ where: { organizationId, eventId } });
    if (count >= limits.maxCandidatesPerEvent) {
      throw new LimitError(`Your plan allows ${limits.maxCandidatesPerEvent} candidates per event.`);
    }
  }
}

/** True when the event is currently accepting votes. */
export function eventAcceptsVotes(event: {
  status: string;
  votingOpensAt: Date | null;
  votingClosesAt: Date | null;
}, now = new Date()): boolean {
  if (event.status !== "PUBLISHED") return false;
  if (event.votingOpensAt && event.votingOpensAt.getTime() > now.getTime()) return false;
  if (event.votingClosesAt && event.votingClosesAt.getTime() <= now.getTime()) return false;
  return true;
}

/** Results are visible publicly only when the event allows it and (if AFTER_CLOSE) voting has ended. */
export function resultsArePublic(event: {
  status: string;
  resultsVisibility: string;
  votingClosesAt: Date | null;
}, now = new Date()): boolean {
  if (event.status === "SUSPENDED" || event.status === "DRAFT" || event.status === "ARCHIVED") return false;
  if (event.resultsVisibility === "HIDDEN") return false;
  if (event.resultsVisibility === "LIVE") return event.status === "PUBLISHED" || event.status === "PAUSED" || event.status === "CLOSED";
  // AFTER_CLOSE
  if (event.votingClosesAt) return event.votingClosesAt.getTime() <= now.getTime();
  return event.status === "CLOSED";
}

/** Generates a unique public slug for an event, retrying on collision. */
export async function uniqueEventSlug(title: string, excludeId?: string): Promise<string> {
  const base = slugify(title) || "vote";
  for (let i = 0; i < 10; i++) {
    const slug = i === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`;
    const taken = await db.votingEvent.findFirst({ where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) }, select: { id: true } });
    if (!taken) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
}

/** Next VTE-YYYY-NNNNNN payment reference. */
export function nextVotePaymentRef(count: number, attempt: number): string {
  const year = new Date().getUTCFullYear();
  return `VTE-${year}-${String(count + attempt + 1).padStart(6, "0")}`;
}
