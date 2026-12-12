import { db } from "@/lib/db";

export type LimitKey = "maxUsers" | "maxStudents" | "maxProducts" | "maxWarehouses";

/** A null limit means unlimited. */
export function isWithinLimit(limit: number | null, current: number, adding = 1): boolean {
  return limit === null || current + adding <= limit;
}

export function isSubscriptionUsable(status: string, trialEndsAt: Date | null, now = Date.now()): boolean {
  if (status === "ACTIVE") return true;
  if (status === "TRIALING") return trialEndsAt === null || trialEndsAt.getTime() > now;
  return false;
}

export class LimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LimitError";
  }
}

/** Server-side guard: throws LimitError when the org's plan can't take more of this resource. */
export async function assertWithinPlan(organizationId: string, key: LimitKey, current: number, adding = 1) {
  const sub = await db.subscription.findUnique({ where: { organizationId }, include: { plan: true } });
  if (!sub) throw new LimitError("No active subscription for this organization.");
  if (!isSubscriptionUsable(sub.status, sub.trialEndsAt)) {
    throw new LimitError("Your subscription has expired. Upgrade your plan to continue.");
  }
  if (!isWithinLimit(sub.plan[key], current, adding)) {
    throw new LimitError(`Your ${sub.plan.name} plan limit (${sub.plan[key]}) has been reached. Upgrade to add more.`);
  }
}
