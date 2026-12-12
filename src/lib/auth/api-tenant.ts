import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { ACTIVE_ORG_COOKIE, SESSION_COOKIE } from "@/lib/auth/constants";

/**
 * Session + active-org resolution for route handlers. Mirrors getTenantContext
 * but without React cache(), which is only reliable inside RSC renders.
 */
export async function getApiTenantContext() {
  const store = await cookies();
  const sessionId = store.get(SESSION_COOKIE)?.value;
  if (!sessionId) return null;

  const session = await db.session.findUnique({ where: { id: sessionId }, include: { user: true } });
  if (!session || session.expiresAt.getTime() < Date.now()) return null;

  const memberships = await db.organizationMember.findMany({
    where: { userId: session.user.id, isActive: true, organization: { deletedAt: null } },
    include: { organization: true },
    orderBy: { createdAt: "asc" },
  });
  if (memberships.length === 0) return { user: session.user, membership: null, memberships };

  const hinted = store.get(ACTIVE_ORG_COOKIE)?.value;
  const membership = memberships.find((m) => m.organizationId === hinted) ?? memberships[0];
  return { user: session.user, membership, memberships };
}
