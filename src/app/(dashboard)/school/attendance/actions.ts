"use server";

import { revalidatePath } from "next/cache";
import { requireTenant } from "@/lib/auth/session";
import { fail, type ActionResult } from "@/lib/actions";
import { applyAttendanceSave } from "@/lib/services/offline-sync";

export async function saveAttendance(input: unknown): Promise<ActionResult<{ saved: number }>> {
  try {
    const ctx = await requireTenant("attendance:write");
    const r = await applyAttendanceSave(ctx, input);
    if (!r.ok) return r;
    if (r.conflicts.length > 0) {
      return { ok: false, error: `${r.conflicts.length} record(s) were changed by someone else — reload and try again.` };
    }
    revalidatePath("/school/attendance");
    revalidatePath("/dashboard");
    return { ok: true, saved: r.saved };
  } catch (err) {
    return fail(err);
  }
}
