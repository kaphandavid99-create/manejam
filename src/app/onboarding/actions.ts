"use server";

import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { ACTIVE_ORG_COOKIE, requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { modulesForType } from "@/lib/modules";
import { onboardingSchema, type OnboardingInput } from "@/lib/validation/onboarding";
import { slugify } from "@/lib/utilities/format";

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function createOrganization(input: OnboardingInput): Promise<ActionResult> {
  const user = await requireUser();

  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const data = parsed.data;

  // Modules must belong to the chosen organization type.
  const allowed = new Set(modulesForType(data.type).map((m) => m.key));
  const modules = data.modules.filter((m) => allowed.has(m));
  if (modules.length === 0) return { ok: false, error: "Select at least one module for this organization type" };

  const plan = await db.subscriptionPlan.findFirst({ where: { isActive: true }, orderBy: { sortOrder: "asc" } });
  if (!plan) return { ok: false, error: "Subscription plans are not configured. Run the database seed." };

  const slug = `${slugify(data.name) || "org"}-${randomBytes(3).toString("hex")}`;
  const trialEndsAt = new Date(Date.now() + plan.trialDays * 86_400_000);

  const organization = await db.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: {
        name: data.name, slug, type: data.type, activeModules: modules,
        email: data.email || null, phone: data.phone || null, address: data.address || null,
        country: data.country.toUpperCase(), currency: data.currency.toUpperCase(), timezone: data.timezone,
        onboardingCompleted: true,
        members: { create: { userId: user.id, role: "OWNER" } },
        subscription: { create: { planId: plan.id, status: "TRIALING", trialEndsAt, currentPeriodEnd: trialEndsAt } },
      },
    });
    await tx.auditLog.create({
      data: { organizationId: org.id, userId: user.id, action: "organization.created", entity: "Organization", entityId: org.id },
    });
    return org;
  });

  (await cookies()).set(ACTIVE_ORG_COOKIE, organization.id, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365,
  });
  return { ok: true };
}
