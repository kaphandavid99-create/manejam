"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireTenant, ForbiddenError } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { modulesForType } from "@/lib/modules";
import { inviteSchema, orgSettingsSchema } from "@/lib/validation/settings";
import { logAudit } from "@/lib/services/audit";
import { rateLimit } from "@/lib/services/rate-limit";
import { assertWithinPlan, LimitError } from "@/lib/services/limits";
import { sendEmail } from "@/lib/services/email";
import type { MemberRole } from "@/generated/prisma/enums";

export type ActionResult<T = undefined> = ({ ok: true } & (T extends undefined ? object : T)) | { ok: false; error: string };

function fail(err: unknown): { ok: false; error: string } {
  if (err instanceof ForbiddenError || err instanceof LimitError) return { ok: false, error: err.message };
  console.error(err);
  return { ok: false, error: "Something went wrong. Please try again." };
}

export async function updateOrganization(input: unknown): Promise<ActionResult> {
  try {
    const { user, organization, organizationId } = await requireTenant("org:manage");
    const parsed = orgSettingsSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
    const d = parsed.data;

    const allowed = new Set(modulesForType(organization.type).map((m) => m.key));
    const modules = d.modules.filter((m) => allowed.has(m));
    if (modules.length === 0) return { ok: false, error: "Keep at least one module for this organization type" };

    const signatories = (d.signatories ?? [])
      .map((s) => ({ title: s.title.trim(), name: s.name.trim() }))
      .filter((s) => s.title || s.name);
    const prev = organization.settings;
    const base = prev && typeof prev === "object" && !Array.isArray(prev) ? (prev as Record<string, unknown>) : {};

    await db.organization.update({
      where: { id: organizationId },
      data: {
        name: d.name, email: d.email || null, phone: d.phone || null, address: d.address || null, city: d.city || null,
        country: d.country.toUpperCase(), currency: d.currency.toUpperCase(), timezone: d.timezone,
        dateFormat: d.dateFormat, activeModules: modules,
        settings: { ...base, reportCard: { signatories } },
      },
    });
    await logAudit({ organizationId, userId: user.id, action: "organization.updated", entity: "Organization", entityId: organizationId });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function inviteMember(input: unknown): Promise<ActionResult<{ link: string; emailed: boolean }>> {
  try {
    const { user, organization, organizationId } = await requireTenant("members:manage");
    if (!rateLimit(`invite:${user.id}`, 20, 60 * 60 * 1000)) return { ok: false, error: "Too many invitations. Try again later." };

    const parsed = inviteSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
    const { email, role } = parsed.data;

    const existing = await db.organizationMember.findFirst({
      where: { organizationId, isActive: true, user: { email } },
      select: { id: true },
    });
    if (existing) return { ok: false, error: "This person is already a member." };

    const [members, pending] = await Promise.all([
      db.organizationMember.count({ where: { organizationId, isActive: true } }),
      db.invitation.count({ where: { organizationId, status: "PENDING", expiresAt: { gt: new Date() } } }),
    ]);
    await assertWithinPlan(organizationId, "maxUsers", members + pending);

    // Replace any earlier pending invite for the same email.
    await db.invitation.updateMany({ where: { organizationId, email, status: "PENDING" }, data: { status: "REVOKED" } });
    const token = randomBytes(24).toString("hex");
    const invitation = await db.invitation.create({
      data: {
        organizationId, email, role: role as MemberRole, token, invitedById: user.id,
        expiresAt: new Date(Date.now() + 7 * 86_400_000),
      },
    });

    const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const link = `${base}/invite/${token}`;
    const emailed = await sendEmail(
      email,
      `You're invited to ${organization.name} on Manejam`,
      `<p>You have been invited to join <strong>${escapeHtml(organization.name)}</strong> as ${role.replace("_", " ").toLowerCase()}.</p><p><a href="${link}">Accept invitation</a> (valid 7 days)</p>`,
    );

    await logAudit({ organizationId, userId: user.id, action: "member.invited", entity: "Invitation", entityId: invitation.id, metadata: { role } });
    revalidatePath("/settings/team");
    return { ok: true, link, emailed };
  } catch (err) {
    return fail(err);
  }
}

export async function revokeInvitation(invitationId: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("members:manage");
    const res = await db.invitation.updateMany({
      where: { id: invitationId, organizationId, status: "PENDING" },
      data: { status: "REVOKED" },
    });
    if (res.count === 0) return { ok: false, error: "Invitation not found." };
    await logAudit({ organizationId, userId: user.id, action: "invitation.revoked", entity: "Invitation", entityId: invitationId });
    revalidatePath("/settings/team");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function changeMemberRole(memberId: string, role: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("members:manage");
    const parsed = inviteSchema.shape.role.safeParse(role);
    if (!parsed.success) return { ok: false, error: "Invalid role." };

    const target = await db.organizationMember.findFirst({ where: { id: memberId, organizationId } });
    if (!target) return { ok: false, error: "Member not found." };
    if (target.role === "OWNER") return { ok: false, error: "The owner's role cannot be changed." };
    if (target.userId === user.id) return { ok: false, error: "You cannot change your own role." };

    await db.organizationMember.update({ where: { id: target.id }, data: { role: parsed.data as MemberRole } });
    await logAudit({ organizationId, userId: user.id, action: "member.role_changed", entity: "OrganizationMember", entityId: memberId, metadata: { role: parsed.data } });
    revalidatePath("/settings/team");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function removeMember(memberId: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("members:manage");
    const target = await db.organizationMember.findFirst({ where: { id: memberId, organizationId } });
    if (!target) return { ok: false, error: "Member not found." };
    if (target.role === "OWNER") return { ok: false, error: "The owner cannot be removed." };
    if (target.userId === user.id) return { ok: false, error: "You cannot remove yourself." };

    await db.organizationMember.update({ where: { id: target.id }, data: { isActive: false } });
    await logAudit({ organizationId, userId: user.id, action: "member.removed", entity: "OrganizationMember", entityId: memberId });
    revalidatePath("/settings/team");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
