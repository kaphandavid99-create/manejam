import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/auth/session", () => ({ ForbiddenError: class ForbiddenError extends Error {} }));

import { parseDateOnly, todayInZone } from "@/lib/actions";
import { academicYearSchema, attendanceSchema, feeStructureSchema, paymentSchema, studentSchema } from "@/lib/validation/school";

describe("school validation", () => {
  it("rejects years that end before they start", () => {
    expect(academicYearSchema.safeParse({ name: "Y", startDate: "2026-09-01", endDate: "2026-01-01" }).success).toBe(false);
    expect(academicYearSchema.safeParse({ name: "Y", startDate: "2026-01-01", endDate: "2026-09-01" }).success).toBe(true);
  });
  it("requires student names and validates optional email", () => {
    expect(studentSchema.safeParse({ firstName: "", lastName: "X" }).success).toBe(false);
    expect(studentSchema.safeParse({ firstName: "A", lastName: "B", email: "bad" }).success).toBe(false);
    expect(studentSchema.safeParse({ firstName: "A", lastName: "B", email: "" }).success).toBe(true);
  });
  it("rejects non-positive money amounts", () => {
    expect(paymentSchema.safeParse({ studentFeeId: "x", amount: 0, method: "CASH" }).success).toBe(false);
    expect(paymentSchema.safeParse({ studentFeeId: "x", amount: -5, method: "CASH" }).success).toBe(false);
    expect(paymentSchema.safeParse({ studentFeeId: "x", amount: "1500.50", method: "MTN_MOMO" }).success).toBe(true);
    expect(feeStructureSchema.safeParse({ name: "T", amount: 0, academicYearId: "y" }).success).toBe(false);
  });
  it("requires at least one attendance record", () => {
    expect(attendanceSchema.safeParse({ classId: "c", date: "2026-01-01", records: [] }).success).toBe(false);
  });
});

describe("date helpers", () => {
  it("parses date-only strings as UTC midnight", () => {
    expect(parseDateOnly("2026-03-05").toISOString()).toBe("2026-03-05T00:00:00.000Z");
  });
  it("resolves the calendar day in the org timezone", () => {
    const instant = new Date("2026-03-05T23:30:00Z");
    expect(todayInZone("UTC", instant).toISOString().slice(0, 10)).toBe("2026-03-05");
    expect(todayInZone("Africa/Douala", instant).toISOString().slice(0, 10)).toBe("2026-03-06");
  });
});
