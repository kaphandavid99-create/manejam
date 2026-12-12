"use server";

import { revalidatePath } from "next/cache";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/services/audit";
import { assertWithinPlan } from "@/lib/services/limits";
import { fail, firstIssue, parseDateOnly, UserError, type ActionResult } from "@/lib/actions";
import { studentSchema, studentUpdateSchema, STUDENT_STATUSES } from "@/lib/validation/school";
import { roleHasPermission } from "@/lib/permissions";

async function nextAdmissionNumber(organizationId: string) {
  const year = new Date().getFullYear();
  let n = await db.student.count({ where: { organizationId } });
  for (let i = 0; i < 20; i++) {
    const candidate = `ADM-${year}-${String(++n).padStart(4, "0")}`;
    const taken = await db.student.findUnique({ where: { organizationId_admissionNumber: { organizationId, admissionNumber: candidate } }, select: { id: true } });
    if (!taken) return candidate;
  }
  throw new UserError("Could not generate an admission number. Enter one manually.");
}

export async function createStudent(input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const { user, organizationId } = await requireTenant("students:write");
    const p = studentSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;

    const active = await db.student.count({ where: { organizationId, deletedAt: null, status: "ACTIVE" } });
    await assertWithinPlan(organizationId, "maxStudents", active);

    let classId: string | null = null;
    let yearId: string | null = null;
    if (d.classId) {
      const [klass, year] = await Promise.all([
        db.schoolClass.findFirst({ where: { id: d.classId, organizationId, deletedAt: null }, select: { id: true, capacity: true } }),
        db.academicYear.findFirst({ where: { organizationId, isCurrent: true }, select: { id: true } }),
      ]);
      if (!klass) return { ok: false, error: "Class not found" };
      if (!year) return { ok: false, error: "Set a current academic year before enrolling students." };
      if (klass.capacity) {
        const enrolled = await db.enrollment.count({ where: { organizationId, classId: klass.id, academicYearId: year.id } });
        if (enrolled >= klass.capacity) return { ok: false, error: "This class is at capacity." };
      }
      classId = klass.id;
      yearId = year.id;
    }

    const admissionNumber = d.admissionNumber || (await nextAdmissionNumber(organizationId));
    const hasGuardian = Boolean(d.guardianFirstName && d.guardianLastName);

    const student = await db.$transaction(async (tx) => {
      const s = await tx.student.create({
        data: {
          organizationId, admissionNumber, firstName: d.firstName, lastName: d.lastName,
          dateOfBirth: d.dateOfBirth ? parseDateOnly(d.dateOfBirth) : null,
          gender: d.gender || null, phone: d.phone || null, email: d.email || null, address: d.address || null,
        },
      });
      if (classId && yearId) await tx.enrollment.create({ data: { organizationId, studentId: s.id, classId, academicYearId: yearId } });
      if (hasGuardian) {
        const g = await tx.guardian.create({
          data: { organizationId, firstName: d.guardianFirstName!, lastName: d.guardianLastName!, phone: d.guardianPhone || null, email: d.guardianEmail || null },
        });
        await tx.studentGuardian.create({ data: { organizationId, studentId: s.id, guardianId: g.id, relationship: d.guardianRelationship || null, isPrimary: true } });
      }
      return s;
    });

    await logAudit({ organizationId, userId: user.id, action: "student.created", entity: "Student", entityId: student.id });
    revalidatePath("/school/students");
    return { ok: true, id: student.id };
  } catch (err) {
    return fail(err);
  }
}

export async function updateStudent(id: string, input: unknown): Promise<ActionResult> {
  try {
    const { user, organizationId, role } = await requireTenant("students:write");
    const p = studentUpdateSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    const canMedical = roleHasPermission(role, "students:medical");
    const res = await db.student.updateMany({
      where: { id, organizationId, deletedAt: null },
      data: {
        phone: d.phone || null, email: d.email || null, address: d.address || null,
        ...(canMedical ? { medicalInfo: d.medicalInfo || null, emergencyContact: d.emergencyContact || null } : {}),
      },
    });
    if (res.count === 0) return { ok: false, error: "Student not found" };
    await logAudit({ organizationId, userId: user.id, action: "student.updated", entity: "Student", entityId: id });
    revalidatePath(`/school/students/${id}`);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function setStudentStatus(id: string, status: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("students:write");
    if (!(STUDENT_STATUSES as readonly string[]).includes(status)) return { ok: false, error: "Invalid status" };
    const res = await db.student.updateMany({
      where: { id, organizationId, deletedAt: null },
      data: { status: status as (typeof STUDENT_STATUSES)[number], ...(status === "ARCHIVED" ? { deletedAt: new Date() } : {}) },
    });
    if (res.count === 0) return { ok: false, error: "Student not found" };
    await logAudit({ organizationId, userId: user.id, action: "student.status_changed", entity: "Student", entityId: id, metadata: { status } });
    revalidatePath("/school/students");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}
