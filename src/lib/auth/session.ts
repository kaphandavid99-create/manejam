import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { roleHasPermission, type Permission } from "@/lib/permissions";
import { ACTIVE_ORG_COOKIE, SESSION_COOKIE } from "@/lib/auth/constants";

export { ACTIVE_ORG_COOKIE, SESSION_COOKIE };

const SESSION_TTL_MS = 30 * 86_400_000; // 30 days

export async function createSession(userId: string) {
  const session = await db.session.create({
    data: { userId, expiresAt: new Date(Date.now() + SESSION_TTL_MS) },
  });
  const store = await cookies();
  store.set(SESSION_COOKIE, session.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: session.expiresAt,
  });
  return session;
}

export async function destroySession() {
  const store = await cookies();
  const id = store.get(SESSION_COOKIE)?.value;
  if (id) await db.session.deleteMany({ where: { id } });
  store.delete(SESSION_COOKIE);
}

/** Returns the signed-in user's database record, or null when there is no valid session. Cached per request. */
export const getCurrentUser = cache(async () => {
  const store = await cookies();
  const id = store.get(SESSION_COOKIE)?.value;
  if (!id) return null;

  const session = await db.session.findUnique({ where: { id }, include: { user: true } });
  if (!session) return null;
  if (session.expiresAt.getTime() < Date.now()) {
    await db.session.delete({ where: { id } }).catch(() => {});
    return null;
  }
  return session.user;
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  return user;
}

/**
 * Platform-level guard. Emails listed in SUPER_ADMIN_EMAILS are promoted on first access;
 * this relies on Google only issuing verified primary emails.
 */
export async function requirePlatformAdmin() {
  const user = await requireUser();
  if (user.platformRole === "SUPER_ADMIN") return user;
  const allowed = (process.env.SUPER_ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (allowed.includes(user.email.toLowerCase())) {
    return db.user.update({ where: { id: user.id }, data: { platformRole: "SUPER_ADMIN" } });
  }
  redirect("/dashboard");
}

/**
 * Resolves the active workspace. The org id from the cookie is only a hint:
 * membership, role and org status are always re-verified against the database.
 */
export const getTenantContext = cache(async () => {
  const user = await getCurrentUser();
  if (!user) return null;

  const memberships = await db.organizationMember.findMany({
    where: { userId: user.id, isActive: true, organization: { deletedAt: null } },
    include: { organization: true },
    orderBy: { createdAt: "asc" },
  });
  if (memberships.length === 0) return { user, membership: null, memberships };

  const hinted = (await cookies()).get(ACTIVE_ORG_COOKIE)?.value;
  const membership = memberships.find((m) => m.organizationId === hinted) ?? memberships[0];
  return { user, membership, memberships };
});

export class ForbiddenError extends Error {
  constructor(message = "You do not have permission to perform this action.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

/** Use at the top of every server action / route handler touching tenant data. */
export async function requireTenant(permission?: Permission) {
  const ctx = await getTenantContext();
  if (!ctx) redirect("/sign-in");
  if (!ctx.membership) redirect("/onboarding");

  const { user, membership } = ctx;
  if (membership.organization.status === "SUSPENDED") throw new ForbiddenError("This organization is suspended.");
  if (permission && !roleHasPermission(membership.role, permission)) throw new ForbiddenError();

  return {
    user,
    organization: membership.organization,
    organizationId: membership.organizationId,
    role: membership.role,
  };
}
