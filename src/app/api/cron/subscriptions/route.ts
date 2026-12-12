import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { notifyPermission } from "@/lib/services/notifications";

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return given.length === want.length && timingSafeEqual(given, want);
}

/** Expires lapsed trials and paid periods. Schedule daily (see vercel.json). */
export async function GET(req: Request) {
  if (!authorized(req)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const now = new Date();
  const lapsed = await db.subscription.findMany({
    where: { OR: [{ status: "TRIALING", trialEndsAt: { lt: now } }, { status: "ACTIVE", currentPeriodEnd: { lt: now } }] },
    select: { id: true, organizationId: true },
    take: 500,
  });
  for (const s of lapsed) {
    const res = await db.subscription.updateMany({
      where: { id: s.id, OR: [{ status: "TRIALING", trialEndsAt: { lt: now } }, { status: "ACTIVE", currentPeriodEnd: { lt: now } }] },
      data: { status: "EXPIRED" },
    });
    if (res.count > 0) {
      await notifyPermission(s.organizationId, "billing:manage", { title: "Subscription expired", body: "Upgrade your plan to keep adding records.", href: "/settings/billing" });
    }
  }
  return Response.json({ expired: lapsed.length });
}
