"use server";

import { revalidatePath } from "next/cache";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { roleHasPermission } from "@/lib/permissions";
import { logAudit } from "@/lib/services/audit";
import { notifyPermission, notifyUsers } from "@/lib/services/notifications";
import { fail, firstIssue, parseDateOnly, UserError, type ActionResult } from "@/lib/actions";
import { employeeSchema, leaveSchema, payrollRunSchema } from "@/lib/validation/business";

export async function createEmployee(input: unknown): Promise<ActionResult> {
  try {
    const { user, organizationId, role } = await requireTenant("employees:write");
    const p = employeeSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    // Only payroll managers may set salary.
    const salary = roleHasPermission(role, "payroll:write") ? d.baseSalary : 0;
    const dept = d.departmentName?.trim();
    const department = dept
      ? await db.department.upsert({ where: { organizationId_name: { organizationId, name: dept } }, update: {}, create: { organizationId, name: dept } })
      : null;
    const e = await db.employee.create({
      data: {
        organizationId, departmentId: department?.id ?? null, firstName: d.firstName, lastName: d.lastName, email: d.email || null,
        phone: d.phone || null, position: d.position || null, hireDate: d.hireDate ? parseDateOnly(d.hireDate) : null, baseSalary: new Prisma.Decimal(salary),
      },
    });
    await logAudit({ organizationId, userId: user.id, action: "employee.created", entity: "Employee", entityId: e.id });
    revalidatePath("/business/employees");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteEmployee(id: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("employees:write");
    const res = await db.employee.updateMany({ where: { id, organizationId, deletedAt: null }, data: { deletedAt: new Date(), isActive: false } });
    if (res.count === 0) return { ok: false, error: "Employee not found" };
    await logAudit({ organizationId, userId: user.id, action: "employee.deleted", entity: "Employee", entityId: id });
    revalidatePath("/business/employees");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function requestLeave(input: unknown): Promise<ActionResult> {
  try {
    const { user, organizationId, role } = await requireTenant("leave:request");
    const p = leaveSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    const manager = roleHasPermission(role, "leave:manage");
    // Non-managers can only request leave for their own employee record.
    const emp = await db.employee.findFirst({
      where: { id: d.employeeId, organizationId, deletedAt: null, ...(manager ? {} : { userId: user.id }) },
      select: { id: true, firstName: true, lastName: true },
    });
    if (!emp) return { ok: false, error: "Employee not found" };
    const l = await db.leaveRequest.create({ data: { organizationId, employeeId: emp.id, startDate: parseDateOnly(d.startDate), endDate: parseDateOnly(d.endDate), reason: d.reason || null } });
    await logAudit({ organizationId, userId: user.id, action: "leave.requested", entity: "LeaveRequest", entityId: l.id });
    await notifyPermission(organizationId, "leave:manage", { title: "Leave request", body: `${emp.firstName} ${emp.lastName}: ${d.startDate} to ${d.endDate}`, href: "/business/employees" }, user.id);
    revalidatePath("/business/employees");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function reviewLeave(id: string, decision: "APPROVED" | "REJECTED"): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("leave:manage");
    if (decision !== "APPROVED" && decision !== "REJECTED") return { ok: false, error: "Invalid decision" };
    const res = await db.leaveRequest.updateMany({ where: { id, organizationId, status: "PENDING" }, data: { status: decision, reviewedById: user.id } });
    if (res.count === 0) return { ok: false, error: "Request not found or already reviewed" };
    await logAudit({ organizationId, userId: user.id, action: `leave.${decision.toLowerCase()}`, entity: "LeaveRequest", entityId: id });
    const req = await db.leaveRequest.findFirst({ where: { id, organizationId }, select: { employee: { select: { userId: true } } } });
    if (req?.employee.userId) await notifyUsers(organizationId, [req.employee.userId], { title: `Leave ${decision.toLowerCase()}`, body: "Your leave request was reviewed.", href: "/business/employees" });
    revalidatePath("/business/employees");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function runPayroll(input: unknown): Promise<ActionResult<{ created: number }>> {
  try {
    const { user, organizationId } = await requireTenant("payroll:write");
    const p = payrollRunSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const pct = new Prisma.Decimal(p.data.deductionsPercent);
    const employees = await db.employee.findMany({ where: { organizationId, deletedAt: null, isActive: true, baseSalary: { gt: 0 } }, select: { id: true, baseSalary: true } });
    if (employees.length === 0) return { ok: false, error: "No active employees with a salary." };
    const rows = employees.map((e) => {
      const deductions = e.baseSalary.times(pct).div(100).toDecimalPlaces(2);
      return { organizationId, employeeId: e.id, period: p.data.period, gross: e.baseSalary, deductions, net: e.baseSalary.minus(deductions) };
    });
    // Existing (employee, period) rows are left untouched, so paid payroll is never rewritten.
    const res = await db.payroll.createMany({ data: rows, skipDuplicates: true });
    await logAudit({ organizationId, userId: user.id, action: "payroll.generated", entity: "Payroll", metadata: { period: p.data.period, created: res.count } });
    revalidatePath("/business/employees");
    return { ok: true, created: res.count };
  } catch (err) {
    return fail(err);
  }
}

export async function markPayrollPaid(id: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("payroll:write");
    const res = await db.payroll.updateMany({ where: { id, organizationId, status: { not: "PAID" } }, data: { status: "PAID", paidAt: new Date() } });
    if (res.count === 0) throw new UserError("Payroll not found or already paid");
    await logAudit({ organizationId, userId: user.id, action: "payroll.paid", entity: "Payroll", entityId: id });
    revalidatePath("/business/employees");
    revalidatePath("/business/finance");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}
