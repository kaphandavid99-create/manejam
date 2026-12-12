"use server";

import { cookies } from "next/headers";
import { ACTIVE_ORG_COOKIE, requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/services/audit";
import { assertWithinPlan, LimitError } from "@/lib/services/limits";
import { rateLimit } from "@/lib/services/rate-limit";

export async function acceptInvitation(token: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireUser();
  if (!rateLimit(`accept:${user.id}`, 10, 10 * 60 * 1000)) return { ok: false, error: "Too many attempts. Try again later." };

  const invitation = await db.invitation.findUnique({ where: { token }, include: { organization: true } });
  if (!invitation || invitation.status !== "PENDING" || invitation.expiresAt < new Date()) {
    return { ok: false, error: "This invitation is invalid or has expired." };
  }
  if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
    return { ok: false, error: `This invitation was sent to ${invitation.email}. Sign in with that address.` };
  }
  if (invitation.organization.status !== "ACTIVE" || invitation.organization.deletedAt) {
    return { ok: false, error: "This organization is not available." };
  }

  try {
    const members = await db.organizationMember.count({ where: { organizationId: invitation.organizationId, isActive: true } });
    await assertWithinPlan(invitation.organizationId, "maxUsers", members);
  } catch (err) {
    if (err instanceof LimitError) return { ok: false, error: err.message };
    throw err;
  }

  await db.$transaction([
    db.organizationMember.upsert({
      where: { organizationId_userId: { organizationId: invitation.organizationId, userId: user.id } },
      update: { role: invitation.role, isActive: true },
      create: { organizationId: invitation.organizationId, userId: user.id, role: invitation.role },
    }),
    db.invitation.update({ where: { id: invitation.id }, data: { status: "ACCEPTED" } }),
  ]);
  await logAudit({ organizationId: invitation.organizationId, userId: user.id, action: "invitation.accepted", entity: "Invitation", entityId: invitation.id });

  (await cookies()).set(ACTIVE_ORG_COOKIE, invitation.organizationId, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365,
  });
  return { ok: true };
}
