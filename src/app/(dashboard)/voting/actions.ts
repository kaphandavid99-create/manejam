"use server";

import { revalidatePath } from "next/cache";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/services/audit";
import { fail, firstIssue, type ActionResult } from "@/lib/actions";
import { eventSchema } from "@/lib/validation/voting";
import {
  assertCanCreateEvent, getOrgVotingLimits, getVotingSettings, uniqueEventSlug,
} from "@/lib/services/voting";
import { Prisma } from "@/generated/prisma/client";
import type { VotingEventStatus } from "@/generated/prisma/enums";

const EVENT_PATH = "/voting";

function toEventData(d: ReturnType<typeof eventSchema.parse>) {
  return {
    title: d.title,
    description: d.description || null,
    eventCategory: d.eventCategory,
    coverImageUrl: d.coverImageUrl || null,
    logoUrl: d.logoUrl || null,
    rules: d.rules || null,
    mode: d.mode,
    access: d.access,
    resultsVisibility: d.resultsVisibility,
    isSecretBallot: d.isSecretBallot,
    pricePerVote: d.mode === "PAID" ? new Prisma.Decimal(d.pricePerVote!) : null,
    currency: (d.currency || "").toUpperCase() || undefined,
    minVotes: d.minVotes,
    maxVotes: d.maxVotes ?? null,
    maxVotesPerVoter: d.maxVotesPerVoter,
    verification: { requireEmail: d.requireEmail, requirePhone: d.requirePhone },
    votingOpensAt: d.votingOpensAt ? new Date(d.votingOpensAt) : null,
    votingClosesAt: d.votingClosesAt ? new Date(d.votingClosesAt) : null,
  };
}

export async function createVotingEvent(input: unknown): Promise<ActionResult<{ id: string; slug: string }>> {
  try {
    const { user, organizationId, organization } = await requireTenant("voting:write");
    const p = eventSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;

    const [settings, limits] = await Promise.all([getVotingSettings(), getOrgVotingLimits(organizationId)]);
    if (d.mode === "PAID") {
      if (!limits.allowPaidVoting) return { ok: false, error: "Paid voting is not enabled on your plan." };
      const price = d.pricePerVote!;
      if (price < settings.minPricePerVote || price > settings.maxPricePerVote) {
        return { ok: false, error: `Price per vote must be between ${settings.minPricePerVote} and ${settings.maxPricePerVote}.` };
      }
      if (d.currency && !settings.supportedCurrencies.includes(d.currency.toUpperCase())) {
        return { ok: false, error: `Currency must be one of: ${settings.supportedCurrencies.join(", ")}` };
      }
    }

    await assertCanCreateEvent(organizationId);
    const slug = await uniqueEventSlug(d.title);
    const event = await db.votingEvent.create({
      data: {
        organizationId, slug,
        ...toEventData(d),
        currency: d.mode === "PAID" ? ((d.currency || organization.currency).toUpperCase()) : organization.currency,
        createdById: user.id,
      },
    });
    await logAudit({ organizationId, userId: user.id, action: "voting.event_created", entity: "VotingEvent", entityId: event.id, metadata: { slug, mode: d.mode } });
    revalidatePath(EVENT_PATH);
    return { ok: true, id: event.id, slug: event.slug };
  } catch (err) {
    return fail(err);
  }
}

export async function updateVotingEvent(id: string, input: unknown): Promise<ActionResult> {
  try {
    const { user, organizationId, organization } = await requireTenant("voting:write");
    const event = await db.votingEvent.findFirst({ where: { id, organizationId, deletedAt: null } });
    if (!event) return { ok: false, error: "Event not found" };
    if (event.status !== "DRAFT" && event.status !== "PAUSED") {
      return { ok: false, error: "Only draft or paused events can be edited." };
    }

    const p = eventSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;

    if (d.mode === "PAID") {
      const [settings, limits] = await Promise.all([getVotingSettings(), getOrgVotingLimits(organizationId)]);
      if (!limits.allowPaidVoting) return { ok: false, error: "Paid voting is not enabled on your plan." };
      if (d.pricePerVote! < settings.minPricePerVote || d.pricePerVote! > settings.maxPricePerVote) {
        return { ok: false, error: `Price per vote must be between ${settings.minPricePerVote} and ${settings.maxPricePerVote}.` };
      }
    }

    await db.votingEvent.update({
      where: { id },
      data: {
        ...toEventData(d),
        currency: d.mode === "PAID" ? ((d.currency || organization.currency).toUpperCase()) : organization.currency,
      },
    });
    await logAudit({ organizationId, userId: user.id, action: "voting.event_updated", entity: "VotingEvent", entityId: id });
    revalidatePath(`${EVENT_PATH}/${id}`);
    revalidatePath(EVENT_PATH);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

const TRANSITIONS: Record<string, VotingEventStatus[]> = {
  publish: ["DRAFT", "PAUSED"],
  unpublish: ["PUBLISHED"],
  pause: ["PUBLISHED"],
  resume: ["PAUSED"],
  close: ["PUBLISHED", "PAUSED"],
  archive: ["DRAFT", "PUBLISHED", "PAUSED", "CLOSED"],
};

const NEXT_STATUS: Record<string, VotingEventStatus> = {
  publish: "PUBLISHED", unpublish: "DRAFT", pause: "PAUSED", resume: "PUBLISHED", close: "CLOSED", archive: "ARCHIVED",
};

export async function setVotingEventStatus(id: string, action: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("voting:write");
    const allowed = TRANSITIONS[action];
    const next = NEXT_STATUS[action];
    if (!allowed || !next) return { ok: false, error: "Unknown action" };

    const res = await db.votingEvent.updateMany({
      where: { id, organizationId, deletedAt: null, status: { in: allowed } },
      data: {
        status: next,
        ...(action === "publish" ? { publishedAt: new Date() } : {}),
      },
    });
    if (res.count === 0) return { ok: false, error: "Event not found or cannot be changed in its current state." };

    await logAudit({ organizationId, userId: user.id, action: `voting.event_${action}`, entity: "VotingEvent", entityId: id });
    revalidatePath(`${EVENT_PATH}/${id}`);
    revalidatePath(EVENT_PATH);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteVotingEvent(id: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("voting:write");
    const res = await db.votingEvent.updateMany({
      where: { id, organizationId, deletedAt: null, status: { in: ["DRAFT", "ARCHIVED"] } },
      data: { deletedAt: new Date(), status: "ARCHIVED" },
    });
    if (res.count === 0) return { ok: false, error: "Only draft or archived events can be deleted." };
    await logAudit({ organizationId, userId: user.id, action: "voting.event_deleted", entity: "VotingEvent", entityId: id });
    revalidatePath(EVENT_PATH);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}
