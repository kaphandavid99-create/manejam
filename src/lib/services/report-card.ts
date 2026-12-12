import { db } from "@/lib/db";
import { DEFAULT_GRADE_SCALE, gradeFor, rankStudents, weightedPercent, type GradeBand } from "@/lib/services/grading";

export type Signatory = { title: string; name: string };

/** Reads report-card signatories (e.g. Head of School) from the org's settings JSON. */
export function reportCardSignatories(settings: unknown): Signatory[] {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) return [];
  const rc = (settings as Record<string, unknown>).reportCard;
  if (!rc || typeof rc !== "object" || Array.isArray(rc)) return [];
  const list = (rc as Record<string, unknown>).signatories;
  if (!Array.isArray(list)) return [];
  return list
    .filter((s): s is { title?: unknown; name?: unknown } => !!s && typeof s === "object")
    .map((s) => ({ title: String(s.title ?? "").trim(), name: String(s.name ?? "").trim() }))
    .filter((s) => s.title || s.name)
    .slice(0, 4);
}

/** Loads an examination (tenant-scoped) with per-student averages, grades and class ranks. */
export async function loadExamination(organizationId: string, examinationId: string) {
  const exam = await db.examination.findFirst({
    where: { id: examinationId, organizationId },
    include: {
      class: { select: { id: true, name: true } },
      academicYear: { select: { name: true } },
      term: { select: { name: true } },
      subjects: { include: { subject: { select: { name: true } } }, orderBy: { subject: { name: "asc" } } },
    },
  });
  if (!exam) return null;

  const [enrollments, results, classSubjects, scaleRows] = await Promise.all([
    db.enrollment.findMany({
      where: { organizationId, classId: exam.classId, academicYearId: exam.academicYearId, student: { deletedAt: null, status: "ACTIVE" } },
      orderBy: { student: { lastName: "asc" } },
      select: { student: { select: { id: true, firstName: true, lastName: true, admissionNumber: true, dateOfBirth: true, gender: true } } },
    }),
    db.studentResult.findMany({ where: { organizationId, examinationSubject: { examinationId } }, select: { studentId: true, examinationSubjectId: true, score: true, remark: true, updatedAt: true } }),
    db.classSubject.findMany({ where: { organizationId, classId: exam.classId }, select: { subjectId: true, coefficient: true } }),
    db.gradeScale.findMany({ where: { organizationId } }),
  ]);

  const scale: GradeBand[] = scaleRows.length
    ? scaleRows.map((r) => ({ grade: r.grade, minScore: Number(r.minScore), maxScore: Number(r.maxScore), remark: r.remark })).sort((a, b) => b.minScore - a.minScore)
    : DEFAULT_GRADE_SCALE;
  const coef = new Map(classSubjects.map((c) => [c.subjectId, Number(c.coefficient)]));

  const students = enrollments.map(({ student }) => {
    const mine = results.filter((r) => r.studentId === student.id);
    const rows = exam.subjects.map((es) => {
      const r = mine.find((x) => x.examinationSubjectId === es.id);
      const score = r ? Number(r.score) : null;
      const maxScore = Number(es.maxScore);
      const percent = score === null ? null : (score / maxScore) * 100;
      return { examSubjectId: es.id, name: es.subject.name, score, maxScore, coefficient: coef.get(es.subjectId) ?? 1, grade: percent === null ? null : gradeFor(percent, scale), updatedAt: r?.updatedAt.toISOString() ?? null };
    });
    const average = weightedPercent(rows.filter((r) => r.score !== null).map((r) => ({ score: r.score!, maxScore: r.maxScore, coefficient: r.coefficient })));
    return { ...student, rows, average, overall: average === null ? null : gradeFor(average, scale) };
  });

  const ranks = rankStudents(students.map((s) => ({ studentId: s.id, average: s.average })));
  return { exam, scale, students: students.map((s) => ({ ...s, rank: ranks.get(s.id) ?? null })) };
}
