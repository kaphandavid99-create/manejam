"use server";

import { revalidatePath } from "next/cache";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/services/audit";
import { fail, firstIssue, parseDateOnly, type ActionResult } from "@/lib/actions";
import { teacherSchema } from "@/lib/validation/school";

export async function createTeacher(input: unknown): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("teachers:write");
    const p = teacherSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    const t = await db.teacher.create({
      data: {
        organizationId, firstName: d.firstName, lastName: d.lastName, email: d.email || null, phone: d.phone || null,
        gender: d.gender || null, qualification: d.qualification || null, hireDate: d.hireDate ? parseDateOnly(d.hireDate) : null,
      },
    });
    await logAudit({ organizationId, userId: user.id, action: "teacher.created", entity: "Teacher", entityId: t.id });
    revalidatePath("/school/teachers");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function setTeacherActive(id: string, isActive: boolean): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("teachers:write");
    const res = await db.teacher.updateMany({ where: { id, organizationId, deletedAt: null }, data: { isActive } });
    if (res.count === 0) return { ok: false, error: "Teacher not found" };
    await logAudit({ organizationId, userId: user.id, action: isActive ? "teacher.activated" : "teacher.deactivated", entity: "Teacher", entityId: id });
    revalidatePath("/school/teachers");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteTeacher(id: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("teachers:write");
    await db.$transaction([
      db.classSubject.updateMany({ where: { organizationId, teacherId: id }, data: { teacherId: null } }),
      db.schoolClass.updateMany({ where: { organizationId, classTeacherId: id }, data: { classTeacherId: null } }),
    ]);
    const res = await db.teacher.updateMany({ where: { id, organizationId, deletedAt: null }, data: { deletedAt: new Date(), isActive: false } });
    if (res.count === 0) return { ok: false, error: "Teacher not found" };
    await logAudit({ organizationId, userId: user.id, action: "teacher.deleted", entity: "Teacher", entityId: id });
    revalidatePath("/school/teachers");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}
