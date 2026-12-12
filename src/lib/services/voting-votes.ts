import { db } from "@/lib/db";
import { logAudit } from "@/lib/services/audit";
import { rateLimit } from "@/lib/services/rate-limit";
import { UserError } from "@/lib/actions";
import { eventAcceptsVotes } from "@/lib/services/voting";

export type FreeVoteInput = {
  eventSlug: string;
  candidateId: string;
  voterEmail?: string;
  voterPhone?: string;
  invitationToken?: string;
  userId?: string | null;
  clientIp?: string;
};

/** Records one free vote. Enforces event rules, dedupe and idempotency. */
export async function castFreeVote(input: FreeVoteInput) {
  const event = await db.votingEvent.findUnique({
    where: { slug: input.eventSlug },
    include: { organization: { select: { id: true, status: true } } },
  });
  if (!event || event.deletedAt || event.status === "SUSPENDED") throw new UserError("This voting event is not available.");
  if (event.organization.status === "SUSPENDED") throw new UserError("This organizer is unavailable.");
  if (event.mode !== "FREE") throw new UserError("This event requires payment.");
  if (!eventAcceptsVotes(event)) throw new UserError("Voting is not open for this event.");

  const verification = (event.verification ?? {}) as { requireEmail?: boolean; requirePhone?: boolean };
  const email = input.voterEmail?.toLowerCase() || null;
  const phone = input.voterPhone?.replace(/[^\d+]/g, "") || null;
  if (verification.requireEmail && !email) throw new UserError("This event requires an email address.");
  if (verification.requirePhone && !phone) throw new UserError("This event requires a phone number.");
  if (!email && !phone && !input.userId) throw new UserError("Enter your email or phone number to vote.");

  // Invite-only events require a valid token.
  if (event.access === "INVITE_ONLY") {
    if (!input.invitationToken) throw new UserError("This is a private vote. Use your invitation link.");
    const invite = await db.voterInvitation.findFirst({
      where: { eventId: event.id, token: input.invitationToken, status: "PENDING" },
    });
    const emailMatch = invite?.email && email && invite.email.toLowerCase() === email;
    const phoneMatch = invite?.phone && phone && invite.phone === phone;
    if (!invite || (!emailMatch && !phoneMatch && invite.email == null && invite.phone == null)) {
      throw new UserError("Invalid or used invitation.");
    }
  }

  if (!rateLimit(`vote:${event.id}:${email ?? phone ?? input.userId ?? input.clientIp}`, 10, 60_000)) {
    throw new UserError("Too many attempts. Please wait a moment.");
  }

  const candidate = await db.candidate.findFirst({
    where: { id: input.candidateId, eventId: event.id, isActive: true },
    select: { id: true, categoryId: true },
  });
  if (!candidate) throw new UserError("Candidate not found.");

  let result: { id: string };
  try {
    result = await db.$transaction(async (tx) => {
    // Find or create the voter record (eligibility), separate from the ballot.
    let voter = null;
    if (email) voter = await tx.voter.findUnique({ where: { eventId_email: { eventId: event.id, email } } });
    if (!voter && phone) voter = await tx.voter.findUnique({ where: { eventId_phone: { eventId: event.id, phone } } });
    if (!voter && input.userId) voter = await tx.voter.findFirst({ where: { eventId: event.id, userId: input.userId } });
    if (!voter) {
      voter = await tx.voter.create({
        data: {
          organizationId: event.organizationId, eventId: event.id,
          userId: input.userId ?? null, email, phone, token: crypto.randomUUID(),
        },
      });
    }

    // Dedupe: how many votes has this voter already cast?
    const cast = await tx.vote.count({ where: { eventId: event.id, voterId: voter.id } });
    const castQty = await tx.vote.aggregate({
      where: { eventId: event.id, voterId: voter.id }, _sum: { quantity: true },
    });
    const used = castQty._sum.quantity ?? cast;
    if (used >= event.maxVotesPerVoter) throw new UserError("You have already used all your votes for this event.");

    // Per-category rule: maxVotesPerVoter applies per category when the event has categories.
    if (candidate.categoryId) {
      const catUsed = await tx.vote.aggregate({
        where: { eventId: event.id, voterId: voter.id, categoryId: candidate.categoryId },
        _sum: { quantity: true },
      });
      if ((catUsed._sum.quantity ?? 0) >= event.maxVotesPerVoter) {
        throw new UserError("You have already voted in this category.");
      }
    }

    return tx.vote.create({
      data: {
        organizationId: event.organizationId, eventId: event.id, voterId: voter.id,
        candidateId: candidate.id, categoryId: candidate.categoryId, quantity: 1,
        source: "FREE",
        // Deterministic key from the in-transaction count: concurrent submissions
        // produce the same key, so the unique constraint lets exactly one through.
        idempotencyKey: `free:${event.id}:${voter.id}:${used}`,
      },
    });
    });
  } catch (err) {
    if (typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002") {
      throw new UserError("You have already voted in this event.");
    }
    throw err;
  }

  // Consume the invitation if one was used.
  if (input.invitationToken) {
    await db.voterInvitation.updateMany({
      where: { eventId: event.id, token: input.invitationToken, status: "PENDING" },
      data: { status: "ACCEPTED" },
    });
  }

  await logAudit({
    organizationId: event.organizationId, action: "voting.vote_cast", entity: "Vote", entityId: result.id,
    metadata: { event: event.slug, candidate: candidate.id, source: "FREE", ip: input.clientIp ?? null },
  });
  return { ok: true as const };
}

/** Aggregated results for organizers/admins: votes per candidate, split free/paid. */
export async function getEventResults(eventId: string) {
  const rows = await db.vote.groupBy({
    by: ["candidateId", "source"],
    where: { eventId },
    _sum: { quantity: true },
    _count: { _all: true },
  });
  const candidates = await db.candidate.findMany({
    where: { eventId },
    select: { id: true, name: true, photoUrl: true, isActive: true, category: { select: { id: true, name: true } } },
  });
  const byCandidate = new Map<string, { free: number; paid: number; ballots: number }>();
  for (const r of rows) {
    const cur = byCandidate.get(r.candidateId) ?? { free: 0, paid: 0, ballots: 0 };
    const qty = r._sum.quantity ?? 0;
    if (r.source === "FREE") cur.free += qty; else cur.paid += qty;
    cur.ballots += r._count._all;
    byCandidate.set(r.candidateId, cur);
  }
  return candidates.map((c) => ({
    ...c,
    freeVotes: byCandidate.get(c.id)?.free ?? 0,
    paidVotes: byCandidate.get(c.id)?.paid ?? 0,
    totalVotes: (byCandidate.get(c.id)?.free ?? 0) + (byCandidate.get(c.id)?.paid ?? 0),
    ballots: byCandidate.get(c.id)?.ballots ?? 0,
  }));
}
