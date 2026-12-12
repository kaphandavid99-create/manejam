import { NextResponse } from "next/server";
import { z } from "zod";
import { getApiTenantContext } from "@/lib/auth/api-tenant";
import { roleHasPermission, type Permission } from "@/lib/permissions";
import { applyAttendanceSave, applyResultsSave, type ConflictItem } from "@/lib/services/offline-sync";
import { fail } from "@/lib/actions";
import type { SyncMutation, SyncResult } from "@/lib/offline/queue";

const mutationSchema = z.object({
  id: z.string().min(1).max(64),
  type: z.enum(["attendance.save", "results.save"]),
  payload: z.unknown(),
});

const bodySchema = z.object({ mutations: z.array(mutationSchema).min(1).max(200) });

/**
 * Receives mutations queued in the browser while offline and applies them.
 * Per-item status is returned so the client can drop applied items, keep
 * retryable errors, and surface conflicts for manual review.
 */
export async function POST(req: Request) {
  const ctx = await getApiTenantContext();
  if (!ctx?.membership) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (ctx.membership.organization.status === "SUSPENDED") {
    return NextResponse.json({ error: "This organization is suspended." }, { status: 403 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid sync payload" }, { status: 400 });

  const tenant = {
    user: ctx.user,
    organization: ctx.membership.organization,
    organizationId: ctx.membership.organizationId,
  };

  const results: SyncResult[] = [];
  for (const m of parsed.data.mutations as Pick<SyncMutation, "id" | "type" | "payload">[]) {
    try {
      const permission: Permission = m.type === "attendance.save" ? "attendance:write" : "results:write";
      if (!roleHasPermission(ctx.membership.role, permission)) {
        results.push({ id: m.id, status: "error", error: "You do not have permission to perform this action." });
        continue;
      }

      const outcome =
        m.type === "attendance.save"
          ? await applyAttendanceSave(tenant, m.payload)
          : await applyResultsSave(tenant, m.payload);

      if (!outcome.ok) {
        results.push({ id: m.id, status: "error", error: outcome.error });
      } else if (outcome.conflicts.length > 0) {
        results.push({ id: m.id, status: "conflict", conflicts: outcome.conflicts as ConflictItem[] });
      } else {
        results.push({ id: m.id, status: "applied" });
      }
    } catch (err) {
      const f = fail(err);
      results.push({ id: m.id, status: "error", error: f.ok ? "Sync failed" : f.error });
    }
  }

  return NextResponse.json({ results });
}
