import { getTenantContext } from "@/lib/auth/session";
import { roleHasPermission, type Permission } from "@/lib/permissions";

/** Tenant resolution for route handlers: returns a JSON error response instead of redirecting. */
export async function apiTenant(permission?: Permission) {
  const ctx = await getTenantContext();
  if (!ctx) return { error: Response.json({ error: "Sign in required" }, { status: 401 }) } as const;
  if (!ctx.membership) return { error: Response.json({ error: "No active organization" }, { status: 403 }) } as const;
  const { user, membership } = ctx;
  if (membership.organization.status === "SUSPENDED") return { error: Response.json({ error: "Organization suspended" }, { status: 403 }) } as const;
  if (permission && !roleHasPermission(membership.role, permission)) return { error: Response.json({ error: "Forbidden" }, { status: 403 }) } as const;
  return { user, organization: membership.organization, organizationId: membership.organizationId, role: membership.role } as const;
}
