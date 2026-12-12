"use server";

import { revalidatePath } from "next/cache";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/services/audit";
import { fail, firstIssue, type ActionResult } from "@/lib/actions";
import { categorySchema, candidateSchema, invitationSchema } from "@/lib/validation/voting";
import { assertCanAddCandidate } from "@/lib/services/voting";
import { randomBytes } from "node:crypto";
import { sendEmail } from "@/lib/services/email";

async function getEvent(organizationId: string, eventId: string) {
  return db.votingEvent.findFirst({ where: { id: eventId, organizationId, deletedAt: null } });
}

function editable(status: string) {
  return status === "DRAFT" || status === "PAUSED" || status === "PUBLISHED";
}

// ── Categories ──────────────────────────────────────────────

export async function addCategory(eventId: string, input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const { user, organizationId } = await requireTenant("voting:write");
    const event = await getEvent(organizationId, eventId);
    if (!event || !editable(event.status)) return { ok: false, error: "Event not found or locked." };
    const p = categorySchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const count = await db.votingCategory.count({ where: { eventId } });
    const cat = await db.votingCategory.create({
      data: { organizationId, eventId, name: p.data.name, description: p.data.description || null, sortOrder: count },
    });
    await logAudit({ organizationId, userId: user.id, action: "voting.category_created", entity: "VotingCategory", entityId: cat.id });
    revalidatePath(`/voting/${eventId}`);
    return { ok: true, id: cat.id };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteCategory(categoryId: string, eventId: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("voting:write");
    const event = await getEvent(organizationId, eventId);
    if (!event || !editable(event.status)) return { ok: false, error: "Event not found or locked." };
    const res = await db.votingCategory.deleteMany({ where: { id: categoryId, eventId, organizationId } });
    if (res.count === 0) return { ok: false, error: "Category not found." };
    await logAudit({ organizationId, userId: user.id, action: "voting.category_deleted", entity: "VotingCategory", entityId: categoryId });
    revalidatePath(`/voting/${eventId}`);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

// ── Candidates ──────────────────────────────────────────────

export async function addCandidate(eventId: string, input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const { user, organizationId } = await requireTenant("voting:write");
    const event = await getEvent(organizationId, eventId);
    if (!event || !editable(event.status)) return { ok: false, error: "Candidates can only be managed before the event closes." };
    const p = candidateSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    if (d.categoryId) {
      const cat = await db.votingCategory.findFirst({ where: { id: d.categoryId, eventId, organizationId } });
      if (!cat) return { ok: false, error: "Category not found." };
    }
    await assertCanAddCandidate(organizationId, eventId);
    const count = await db.candidate.count({ where: { eventId } });
    const c = await db.candidate.create({
      data: {
        organizationId, eventId, name: d.name, tagline: d.tagline || null, photoUrl: d.photoUrl || null,
        bio: d.bio || "", categoryId: d.categoryId || null, isActive: d.isActive, sortOrder: count,
      },
    });
    await logAudit({ organizationId, userId: user.id, action: "voting.candidate_created", entity: "Candidate", entityId: c.id });
    revalidatePath(`/voting/${eventId}`);
    return { ok: true, id: c.id };
  } catch (err) {
    return fail(err);
  }
}

export async function updateCandidate(candidateId: string, eventId: string, input: unknown): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("voting:write");
    const event = await getEvent(organizationId, eventId);
    if (!event || !editable(event.status)) return { ok: false, error: "Candidates can only be managed before the event closes." };
    const p = candidateSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    if (d.categoryId) {
      const cat = await db.votingCategory.findFirst({ where: { id: d.categoryId, eventId, organizationId } });
      if (!cat) return { ok: false, error: "Category not found." };
    }
    const res = await db.candidate.updateMany({
      where: { id: candidateId, eventId, organizationId },
      data: {
        name: d.name, tagline: d.tagline || null, photoUrl: d.photoUrl || null, bio: d.bio || "",
        categoryId: d.categoryId || null, isActive: d.isActive,
      },
    });
    if (res.count === 0) return { ok: false, error: "Candidate not found." };
    await logAudit({ organizationId, userId: user.id, action: "voting.candidate_updated", entity: "Candidate", entityId: candidateId });
    revalidatePath(`/voting/${eventId}`);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteCandidate(candidateId: string, eventId: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("voting:write");
    const event = await getEvent(organizationId, eventId);
    if (!event || !editable(event.status)) return { ok: false, error: "Candidates can only be removed before the event closes." };
    const votes = await db.vote.count({ where: { candidateId, eventId } });
    if (votes > 0) return { ok: false, error: "This candidate already has votes and cannot be removed." };
    const res = await db.candidate.deleteMany({ where: { id: candidateId, eventId, organizationId } });
    if (res.count === 0) return { ok: false, error: "Candidate not found." };
    await logAudit({ organizationId, userId: user.id, action: "voting.candidate_deleted", entity: "Candidate", entityId: candidateId });
    revalidatePath(`/voting/${eventId}`);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

// ── Invitations ─────────────────────────────────────────────

export async function inviteVoters(eventId: string, input: unknown): Promise<ActionResult<{ count: number }>> {
  try {
    const { user, organizationId, organization } = await requireTenant("voting:write");
    const event = await getEvent(organizationId, eventId);
    if (!event || !editable(event.status)) return { ok: false, error: "Event not found or locked." };
    const p = invitationSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };

    const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    let created = 0;
    for (const email of p.data.emails) {
      const token = randomBytes(24).toString("hex");
      const inv = await db.voterInvitation.create({
        data: { organizationId, eventId, email, token },
      });
      created++;
      const link = `${base}/vote/${event.slug}?invite=${token}`;
      await sendEmail(
        email,
        `You're invited to vote: ${event.title}`,
        `<p>${organization.name} invited you to vote in <strong>${event.title}</strong>.</p><p><a href="${link}">Vote now</a></p>`,
      );
      void inv;
    }
    await logAudit({ organizationId, userId: user.id, action: "voting.invitations_sent", entity: "VotingEvent", entityId: eventId, metadata: { count: created } });
    revalidatePath(`/voting/${eventId}`);
    return { ok: true, count: created };
  } catch (err) {
    return fail(err);
  }
}

export async function revokeInvitation(invitationId: string, eventId: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("voting:write");
    const res = await db.voterInvitation.updateMany({
      where: { id: invitationId, eventId, organizationId, status: "PENDING" },
      data: { status: "REVOKED" },
    });
    if (res.count === 0) return { ok: false, error: "Invitation not found." };
    await logAudit({ organizationId, userId: user.id, action: "voting.invitation_revoked", entity: "VoterInvitation", entityId: invitationId });
    revalidatePath(`/voting/${eventId}`);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}
