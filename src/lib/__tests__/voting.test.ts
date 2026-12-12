import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));
import { Prisma } from "@/generated/prisma/client";
import { computeVoteTotals, eventAcceptsVotes, nextVotePaymentRef, resultsArePublic, votingLimitsFromFeatures, DEFAULT_VOTING_SETTINGS } from "@/lib/services/voting";

describe("computeVoteTotals", () => {
  it("splits gross into commission and organizer share", () => {
    const gross = new Prisma.Decimal("1000");
    const { commissionAmount, organizerAmount } = computeVoteTotals(gross, 10);
    expect(commissionAmount.toString()).toBe("100");
    expect(organizerAmount.toString()).toBe("900");
  });

  it("handles the spec example: 100 FCFA × 10 votes at 10%", () => {
    const gross = new Prisma.Decimal(100).times(10);
    const { commissionAmount, organizerAmount } = computeVoteTotals(gross, 10);
    expect(gross.toString()).toBe("1000");
    expect(commissionAmount.toString()).toBe("100");
    expect(organizerAmount.toString()).toBe("900");
  });

  it("supports zero commission for free-tier configurations", () => {
    const { commissionAmount, organizerAmount } = computeVoteTotals(new Prisma.Decimal("500"), 0);
    expect(commissionAmount.toString()).toBe("0");
    expect(organizerAmount.toString()).toBe("500");
  });

  it("rounds to 2 decimal places", () => {
    const { commissionAmount } = computeVoteTotals(new Prisma.Decimal("333.33"), 10);
    expect(commissionAmount.toDecimalPlaces(2).toString()).toBe("33.33");
  });
});

describe("votingLimitsFromFeatures", () => {
  it("uses platform defaults when features are absent", () => {
    const l = votingLimitsFromFeatures(null, DEFAULT_VOTING_SETTINGS);
    expect(l.maxActiveEvents).toBe(DEFAULT_VOTING_SETTINGS.maxActiveEventsDefault);
    expect(l.allowPaidVoting).toBe(DEFAULT_VOTING_SETTINGS.paidVotingEnabledDefault);
  });

  it("reads per-plan overrides", () => {
    const l = votingLimitsFromFeatures({ voting: { maxActiveEvents: 5, maxCandidatesPerEvent: 20, allowPaidVoting: false } }, DEFAULT_VOTING_SETTINGS);
    expect(l).toEqual({ maxActiveEvents: 5, maxCandidatesPerEvent: 20, allowPaidVoting: false });
  });

  it("treats explicit null as unlimited", () => {
    const l = votingLimitsFromFeatures({ voting: { maxActiveEvents: null, maxCandidatesPerEvent: null } }, DEFAULT_VOTING_SETTINGS);
    expect(l.maxActiveEvents).toBeNull();
    expect(l.maxCandidatesPerEvent).toBeNull();
  });
});

describe("eventAcceptsVotes", () => {
  const now = new Date("2026-06-15T12:00:00Z");
  const base = { status: "PUBLISHED", votingOpensAt: null, votingClosesAt: null };

  it("accepts votes on a published event within the window", () => {
    expect(eventAcceptsVotes(base, now)).toBe(true);
  });

  it("rejects drafts, paused and closed events", () => {
    for (const status of ["DRAFT", "PAUSED", "CLOSED", "SUSPENDED", "ARCHIVED"]) {
      expect(eventAcceptsVotes({ ...base, status }, now)).toBe(false);
    }
  });

  it("respects open/close windows", () => {
    expect(eventAcceptsVotes({ ...base, votingOpensAt: new Date("2026-06-16") }, now)).toBe(false);
    expect(eventAcceptsVotes({ ...base, votingClosesAt: new Date("2026-06-14") }, now)).toBe(false);
    expect(eventAcceptsVotes({ ...base, votingOpensAt: new Date("2026-06-14"), votingClosesAt: new Date("2026-06-16") }, now)).toBe(true);
  });
});

describe("resultsArePublic", () => {
  const now = new Date("2026-06-15T12:00:00Z");

  it("hides results for drafts and hidden events", () => {
    expect(resultsArePublic({ status: "DRAFT", resultsVisibility: "LIVE", votingClosesAt: null }, now)).toBe(false);
    expect(resultsArePublic({ status: "PUBLISHED", resultsVisibility: "HIDDEN", votingClosesAt: null }, now)).toBe(false);
  });

  it("shows live results while published", () => {
    expect(resultsArePublic({ status: "PUBLISHED", resultsVisibility: "LIVE", votingClosesAt: null }, now)).toBe(true);
  });

  it("shows after-close results only once voting ended", () => {
    const future = { status: "PUBLISHED", resultsVisibility: "AFTER_CLOSE", votingClosesAt: new Date("2026-06-20") };
    const past = { ...future, votingClosesAt: new Date("2026-06-10") };
    expect(resultsArePublic(future, now)).toBe(false);
    expect(resultsArePublic(past, now)).toBe(true);
  });
});

describe("nextVotePaymentRef", () => {
  it("formats VTE-YYYY-NNNNNN", () => {
    const ref = nextVotePaymentRef(41, 0);
    expect(ref).toMatch(/^VTE-\d{4}-000042$/);
  });
});
