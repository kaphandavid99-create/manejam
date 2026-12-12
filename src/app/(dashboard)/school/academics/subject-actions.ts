"use server";

import { revalidatePath } from "next/cache";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { fail, firstIssue, type ActionResult } from "@/lib/actions";
import { classSubjectSchema, subjectSchema } from "@/lib/validation/school";

export async function createSubject(input: unknown): Promise<ActionResult> {
  try {
    const { organizationId } = await requireTenant("academics:write");
    const p = subjectSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    await db.subject.create({ data: { organizationId, name: p.data.name, code: p.data.code || null } });
    revalidatePath("/school/academics");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function assignSubjectToClass(input: unknown): Promise<ActionResult> {
  try {
    const { organizationId } = await requireTenant("academics:write");
    const p = classSubjectSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    const [klass, subject, teacher] = await Promise.all([
      db.schoolClass.findFirst({ where: { id: d.classId, organizationId, deletedAt: null }, select: { id: true } }),
      db.subject.findFirst({ where: { id: d.subjectId, organizationId }, select: { id: true } }),
      d.teacherId ? db.teacher.findFirst({ where: { id: d.teacherId, organizationId, deletedAt: null }, select: { id: true } }) : null,
    ]);
    if (!klass || !subject) return { ok: false, error: "Class or subject not found" };
    if (d.teacherId && !teacher) return { ok: false, error: "Teacher not found" };
    const data = { teacherId: teacher?.id ?? null, coefficient: new Prisma.Decimal(d.coefficient) };
    await db.classSubject.upsert({
      where: { classId_subjectId: { classId: klass.id, subjectId: subject.id } },
      create: { organizationId, classId: klass.id, subjectId: subject.id, ...data },
      update: data,
    });
    revalidatePath("/school/academics");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function removeClassSubject(id: string): Promise<ActionResult> {
  try {
    const { organizationId } = await requireTenant("academics:write");
    const res = await db.classSubject.deleteMany({ where: { id, organizationId } });
    if (res.count === 0) return { ok: false, error: "Not found" };
    revalidatePath("/school/academics");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}
