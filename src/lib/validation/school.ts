import { z } from "zod";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date");
const optionalText = z.string().trim().max(200).optional().or(z.literal(""));
const optionalEmail = z.string().trim().email("Invalid email").optional().or(z.literal(""));

export const academicYearSchema = z
  .object({ name: z.string().trim().min(1, "Name is required").max(50), startDate: dateStr, endDate: dateStr, isCurrent: z.boolean().default(false) })
  .refine((v) => v.endDate > v.startDate, { message: "End date must be after start date" });

export const termSchema = z
  .object({ academicYearId: z.string().min(1), name: z.string().trim().min(1, "Name is required").max(50), startDate: dateStr, endDate: dateStr })
  .refine((v) => v.endDate > v.startDate, { message: "End date must be after start date" });

export const classSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  level: z.coerce.number().int().min(0).max(30).optional(),
  capacity: z.coerce.number().int().min(1).max(500).optional(),
});

export const studentSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  admissionNumber: z.string().trim().max(40).optional().or(z.literal("")),
  dateOfBirth: dateStr.optional().or(z.literal("")),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional().or(z.literal("")),
  phone: optionalText,
  email: optionalEmail,
  address: optionalText,
  classId: z.string().optional().or(z.literal("")),
  guardianFirstName: optionalText,
  guardianLastName: optionalText,
  guardianPhone: optionalText,
  guardianEmail: optionalEmail,
  guardianRelationship: optionalText,
});

export const STUDENT_STATUSES = ["ACTIVE", "TRANSFERRED", "GRADUATED", "SUSPENDED", "ARCHIVED"] as const;

export const attendanceSchema = z.object({
  classId: z.string().min(1),
  date: dateStr,
  records: z.array(z.object({
    studentId: z.string().min(1),
    status: z.enum(["PRESENT", "ABSENT", "LATE", "EXCUSED"]),
    note: z.string().max(200).optional(),
    /** ISO timestamp of the attendance row the client saw (null = none). Used for offline conflict detection. */
    baseUpdatedAt: z.string().max(40).nullish(),
  })).min(1, "No students to record").max(1000),
});

const money = z.coerce.number().positive("Amount must be greater than zero").max(1_000_000_000_000);

export const feeStructureSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  amount: money,
  academicYearId: z.string().min(1, "Select an academic year"),
  termId: z.string().optional().or(z.literal("")),
  classId: z.string().optional().or(z.literal("")),
  dueDate: dateStr.optional().or(z.literal("")),
});

export const paymentSchema = z.object({
  studentFeeId: z.string().min(1),
  amount: money,
  method: z.enum(["CASH", "BANK_TRANSFER", "MTN_MOMO", "ORANGE_MONEY", "CARD", "OTHER"]),
  reference: z.string().trim().max(100).optional().or(z.literal("")),
});

export const teacherSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  email: optionalEmail,
  phone: optionalText,
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional().or(z.literal("")),
  qualification: optionalText,
  hireDate: dateStr.optional().or(z.literal("")),
});

export const subjectSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  code: z.string().trim().max(20).optional().or(z.literal("")),
});

export const classSubjectSchema = z.object({
  classId: z.string().min(1),
  subjectId: z.string().min(1),
  teacherId: z.string().optional().or(z.literal("")),
  coefficient: z.coerce.number().positive().max(100).default(1),
});

export const examSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  academicYearId: z.string().min(1, "Select an academic year"),
  termId: z.string().optional().or(z.literal("")),
  classId: z.string().min(1, "Select a class"),
  maxScore: z.coerce.number().positive().max(10000).default(100),
  subjectIds: z.array(z.string().min(1)).min(1, "Select at least one subject").max(50),
});

export const resultsSchema = z.object({
  examinationId: z.string().min(1),
  entries: z
    .array(z.object({
      studentId: z.string().min(1),
      examinationSubjectId: z.string().min(1),
      score: z.number().min(0).max(100000).nullable(),
      /** ISO timestamp of the result row the client saw (null = none). Used for offline conflict detection. */
      baseUpdatedAt: z.string().max(40).nullish(),
    }))
    .min(1)
    .max(5000),
});

export const studentUpdateSchema = z.object({
  phone: optionalText,
  email: optionalEmail,
  address: optionalText,
  medicalInfo: z.string().trim().max(2000).optional().or(z.literal("")),
  emergencyContact: z.string().trim().max(200).optional().or(z.literal("")),
});
