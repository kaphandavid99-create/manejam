import { db } from "@/lib/db";
import { headers } from "next/headers";

type AuditInput = {
  organizationId?: string | null;
  userId?: string | null;
  action: string;
  entity?: string;
  entityId?: string;
  metadata?: Record<string, string | number | boolean | null>;
};

/** Best-effort audit trail: failures are logged but never break the user's action. */
export async function logAudit(input: AuditInput) {
  try {
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    await db.auditLog.create({ data: { ...input, ip } });
  } catch (err) {
    console.error("audit log failed", err);
  }
}
