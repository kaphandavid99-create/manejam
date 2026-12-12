"use server";

import { revalidatePath } from "next/cache";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { fail, type ActionResult } from "@/lib/actions";

export async function markNotificationRead(id: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant();
    await db.notification.updateMany({ where: { id, userId: user.id, organizationId, readAt: null }, data: { readAt: new Date() } });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function markAllNotificationsRead(): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant();
    await db.notification.updateMany({ where: { userId: user.id, organizationId, readAt: null }, data: { readAt: new Date() } });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}
