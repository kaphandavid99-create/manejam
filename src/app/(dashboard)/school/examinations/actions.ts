"use server";

import { revalidatePath } from "next/cache";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { logAudit } from "@/lib/services/audit";
import { fail, firstIssue, type ActionResult } from "@/lib/actions";
import { applyResultsSave } from "@/lib/services/offline-sync";
import { examSchema, resultsSchema } from "@/lib/validation/school";

export async function createExamination(input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const { user, organizationId } = await requireTenant("exams:write");
    const p = examSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;

    const [year, term, klass, subjects] = await Promise.all([
      db.academicYear.findFirst({ where: { id: d.academicYearId, organizationId }, select: { id: true } }),
      d.termId ? db.term.findFirst({ where: { id: d.termId, organizationId, academicYearId: d.academicYearId }, select: { id: true } }) : null,
      db.schoolClass.findFirst({ where: { id: d.classId, organizationId, deletedAt: null }, select: { id: true } }),
      db.subject.findMany({ where: { organizationId, id: { in: d.subjectIds } }, select: { id: true } }),
    ]);
    if (!year) return { ok: false, error: "Academic year not found" };
    if (d.termId && !term) return { ok: false, error: "Term not found for that year" };
    if (!klass) return { ok: false, error: "Class not found" };
    if (subjects.length !== new Set(d.subjectIds).size) return { ok: false, error: "One or more subjects were not found" };

    const exam = await db.examination.create({
      data: {
        organizationId, name: d.name, academicYearId: year.id, termId: term?.id ?? null, classId: klass.id,
        subjects: { create: subjects.map((s) => ({ organizationId, subjectId: s.id, maxScore: new Prisma.Decimal(d.maxScore) })) },
      },
    });
    await logAudit({ organizationId, userId: user.id, action: "examination.created", entity: "Examination", entityId: exam.id });
    revalidatePath("/school/examinations");
    return { ok: true, id: exam.id };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteExamination(id: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("exams:write");
    const res = await db.examination.deleteMany({ where: { id, organizationId } });
    if (res.count === 0) return { ok: false, error: "Examination not found" };
    await logAudit({ organizationId, userId: user.id, action: "examination.deleted", entity: "Examination", entityId: id });
    revalidatePath("/school/examinations");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function saveResults(input: unknown): Promise<ActionResult<{ saved: number }>> {
  try {
    const ctx = await requireTenant("results:write");
    const p = resultsSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const { examinationId } = p.data;

    const r = await applyResultsSave(ctx, input);
    if (!r.ok) return r;
    if (r.conflicts.length > 0) {
      return { ok: false, error: `${r.conflicts.length} score(s) were changed by someone else — reload and try again.` };
    }
    revalidatePath(`/school/examinations/${examinationId}`);
    return { ok: true, saved: r.saved };
  } catch (err) {
    return fail(err);
  }
}
