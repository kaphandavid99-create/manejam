"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ACTIVE_ORG_COOKIE, requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export async function switchOrganization(organizationId: string) {
  const user = await requireUser();
  // Never trust the id from the client: only accept orgs the user actively belongs to.
  const membership = await db.organizationMember.findFirst({
    where: { userId: user.id, organizationId, isActive: true, organization: { deletedAt: null } },
    select: { organizationId: true },
  });
  if (!membership) redirect("/dashboard");

  (await cookies()).set(ACTIVE_ORG_COOKIE, membership.organizationId, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath("/", "layout");
}
