/**
 * Shared write path for attendance and exam results.
 * Used by the online server actions AND by POST /api/sync for offline-queued
 * mutations. When a record carries `baseUpdatedAt` (the row version the client
 * saw before going offline), rows that changed on the server since are skipped
 * and reported as conflicts instead of being overwritten.
 */

import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { logAudit } from "@/lib/services/audit";
import { firstIssue, parseDateOnly, todayInZone, UserError } from "@/lib/actions";
import { attendanceSchema, resultsSchema } from "@/lib/validation/school";

export interface SyncContext {
  user: { id: string };
  organization: { timezone: string };
  organizationId: string;
}

export interface ConflictItem {
  /** attendance: studentId · results: `${studentId}|${examinationSubjectId}` */
  key: string;
  reason: string;
}

export type ApplyOutcome =
  | { ok: true; saved: number; conflicts: ConflictItem[] }
  | { ok: false; error: string };

function baseTime(v: string | null | undefined): number | null {
  if (v == null) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}

/** Returns true when the server row is newer than what the client based its edit on. */
function isStale(base: string | null | undefined, serverUpdatedAt: Date): boolean {
  const baseMs = baseTime(base);
  // base null/invalid means "client saw no usable version" — treat any existing row as newer only
  // when the client explicitly claimed none existed is handled by callers; here compare timestamps.
  if (baseMs === null) return false;
  return serverUpdatedAt.getTime() > baseMs;
}

export async function applyAttendanceSave(ctx: SyncContext, input: unknown): Promise<ApplyOutcome> {
  const p = attendanceSchema.safeParse(input);
  if (!p.success) return { ok: false, error: firstIssue(p.error) };
  const { classId, date, records } = p.data;

  const day = parseDateOnly(date);
  if (day.getTime() > todayInZone(ctx.organization.timezone).getTime()) return { ok: false, error: "You can't record attendance for a future date." };

  const klass = await db.schoolClass.findFirst({ where: { id: classId, organizationId: ctx.organizationId, deletedAt: null }, select: { id: true } });
  if (!klass) return { ok: false, error: "Class not found" };

  const enrolled = await db.enrollment.findMany({
    where: { organizationId: ctx.organizationId, classId, studentId: { in: records.map((r) => r.studentId) } },
    select: { studentId: true },
  });
  const valid = new Set(enrolled.map((e) => e.studentId));
  const rows = records.filter((r) => valid.has(r.studentId));
  if (rows.length === 0) return { ok: false, error: "No valid students to record." };

  // Conflict detection: only when the client sent base versions (offline-queued saves).
  const wantsCheck = rows.some((r) => r.baseUpdatedAt !== undefined);
  const existing = wantsCheck
    ? await db.attendance.findMany({
        where: { organizationId: ctx.organizationId, studentId: { in: rows.map((r) => r.studentId) }, date: day },
        select: { studentId: true, updatedAt: true },
      })
    : [];
  const existingByStudent = new Map(existing.map((e) => [e.studentId, e.updatedAt]));

  const conflicts: ConflictItem[] = [];
  const applicable = rows.filter((r) => {
    if (!wantsCheck || r.baseUpdatedAt === undefined) return true;
    const server = existingByStudent.get(r.studentId);
    if (server) {
      const stale = r.baseUpdatedAt == null ? true : isStale(r.baseUpdatedAt, server);
      if (stale) {
        conflicts.push({ key: r.studentId, reason: "Attendance for this student was changed on the server after it was saved offline." });
        return false;
      }
    } else if (r.baseUpdatedAt != null) {
      conflicts.push({ key: r.studentId, reason: "This attendance record no longer exists on the server." });
      return false;
    }
    return true;
  });

  // Atomic per sheet: if anything conflicts, apply nothing and flag the whole save.
  if (conflicts.length > 0) return { ok: true, saved: 0, conflicts };

  if (applicable.length > 0) {
    await db.$transaction(
      applicable.map((r) =>
        db.attendance.upsert({
          where: { studentId_date: { studentId: r.studentId, date: day } },
          create: { organizationId: ctx.organizationId, studentId: r.studentId, classId, date: day, status: r.status, note: r.note || null, recordedById: ctx.user.id },
          update: { status: r.status, note: r.note || null, classId, recordedById: ctx.user.id },
        }),
      ),
    );
  }
  await logAudit({
    organizationId: ctx.organizationId, userId: ctx.user.id, action: "attendance.saved", entity: "SchoolClass", entityId: classId,
    metadata: { date, count: applicable.length, conflicts: conflicts.length },
  });
  return { ok: true, saved: applicable.length, conflicts };
}

export async function applyResultsSave(ctx: SyncContext, input: unknown): Promise<ApplyOutcome> {
  const p = resultsSchema.safeParse(input);
  if (!p.success) return { ok: false, error: firstIssue(p.error) };
  const { examinationId, entries } = p.data;

  const exam = await db.examination.findFirst({
    where: { id: examinationId, organizationId: ctx.organizationId },
    select: { classId: true, academicYearId: true, subjects: { select: { id: true, maxScore: true } } },
  });
  if (!exam) return { ok: false, error: "Examination not found" };
  const max = new Map(exam.subjects.map((s) => [s.id, s.maxScore]));

  const enrolled = await db.enrollment.findMany({
    where: { organizationId: ctx.organizationId, classId: exam.classId, academicYearId: exam.academicYearId, studentId: { in: entries.map((e) => e.studentId) } },
    select: { studentId: true },
  });
  const students = new Set(enrolled.map((e) => e.studentId));

  // Conflict detection: only when the client sent base versions.
  const wantsCheck = entries.some((e) => e.baseUpdatedAt !== undefined);
  const existing = wantsCheck
    ? await db.studentResult.findMany({
        where: {
          organizationId: ctx.organizationId,
          studentId: { in: entries.map((e) => e.studentId) },
          examinationSubjectId: { in: entries.map((e) => e.examinationSubjectId) },
        },
        select: { studentId: true, examinationSubjectId: true, updatedAt: true },
      })
    : [];
  const existingByKey = new Map(existing.map((e) => [`${e.studentId}|${e.examinationSubjectId}`, e.updatedAt]));

  const conflicts: ConflictItem[] = [];
  const applicable: typeof entries = [];
  for (const e of entries) {
    const limit = max.get(e.examinationSubjectId);
    if (!limit || !students.has(e.studentId)) throw new UserError("Invalid student or subject in submission.");
    if (e.baseUpdatedAt !== undefined) {
      const server = existingByKey.get(`${e.studentId}|${e.examinationSubjectId}`);
      const key = `${e.studentId}|${e.examinationSubjectId}`;
      if (server) {
        const stale = e.baseUpdatedAt == null ? true : isStale(e.baseUpdatedAt, server);
        if (stale) {
          conflicts.push({ key, reason: "This score was changed on the server after it was saved offline." });
          continue;
        }
      } else if (e.baseUpdatedAt != null) {
        conflicts.push({ key, reason: "This result no longer exists on the server." });
        continue;
      }
    }
    applicable.push(e);
  }

  // Atomic per sheet: if anything conflicts, apply nothing and flag the whole save.
  if (conflicts.length > 0) return { ok: true, saved: 0, conflicts };

  const ops: Prisma.PrismaPromise<unknown>[] = [];
  for (const e of applicable) {
    const limit = max.get(e.examinationSubjectId)!;
    if (e.score === null) {
      ops.push(db.studentResult.deleteMany({ where: { organizationId: ctx.organizationId, studentId: e.studentId, examinationSubjectId: e.examinationSubjectId } }));
      continue;
    }
    const score = new Prisma.Decimal(e.score).toDecimalPlaces(2);
    if (score.gt(limit)) throw new UserError(`A score exceeds the maximum of ${limit.toString()}.`);
    ops.push(
      db.studentResult.upsert({
        where: { studentId_examinationSubjectId: { studentId: e.studentId, examinationSubjectId: e.examinationSubjectId } },
        create: { organizationId: ctx.organizationId, studentId: e.studentId, examinationSubjectId: e.examinationSubjectId, score, enteredById: ctx.user.id },
        update: { score, enteredById: ctx.user.id },
      }),
    );
  }
  if (ops.length > 0) await db.$transaction(ops);
  await logAudit({
    organizationId: ctx.organizationId, userId: ctx.user.id, action: "results.saved", entity: "Examination", entityId: examinationId,
    metadata: { count: applicable.length, conflicts: conflicts.length },
  });
  return { ok: true, saved: applicable.length, conflicts };
}
