"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRun } from "@/components/use-run";
import { createEmployee, deleteEmployee, markPayrollPaid, requestLeave, reviewLeave, runPayroll } from "@/app/(dashboard)/business/employees/actions";

type Emp = { id: string; name: string; position: string; department: string; salary: string | null };
type Leave = { id: string; employee: string; range: string; reason: string; status: string };
type Pay = { id: string; employee: string; period: string; gross: string; deductions: string; net: string; status: string };

export function EmployeesManager({
  employees, leaveEmployees, leaves, payrolls, today, perms,
}: {
  employees: Emp[]; leaveEmployees: { id: string; name: string }[]; leaves: Leave[]; payrolls: Pay[]; today: string;
  perms: { write: boolean; payrollRead: boolean; payrollWrite: boolean; leaveRequest: boolean; leaveManage: boolean };
}) {
  const { pending, run } = useRun();
  const blank = { firstName: "", lastName: "", email: "", phone: "", position: "", departmentName: "", hireDate: "", baseSalary: "0" };
  const [f, setF] = useState(blank);
  const [lv, setLv] = useState({ employeeId: leaveEmployees[0]?.id ?? "", startDate: today, endDate: today, reason: "" });
  const [pr, setPr] = useState({ period: today.slice(0, 7), deductionsPercent: "0" });

  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section>
          <h2 className="mb-2 text-sm font-medium">Employees</h2>
          {employees.length === 0 ? (
            <p className="rounded-xl border border-dashed bg-card p-10 text-center text-sm text-muted-foreground">No employees yet.</p>
          ) : (
            <div className="divide-y rounded-xl border bg-card text-sm">
              {employees.map((e) => (
                <div key={e.id} className="flex items-center justify-between gap-2 p-3">
                  <div><p className="font-medium">{e.name}</p><p className="text-xs text-muted-foreground">{[e.position, e.department].filter(Boolean).join(" · ") || "—"}</p></div>
                  <div className="flex items-center gap-3">
                    {e.salary && <span className="text-muted-foreground">{e.salary}</span>}
                    {perms.write && <Button size="sm" variant="ghost" disabled={pending} onClick={() => { if (confirm(`Remove ${e.name}?`)) run(() => deleteEmployee(e.id), "Employee removed"); }}>Remove</Button>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        {perms.write && (
          <aside className="h-fit space-y-2 rounded-xl border bg-card p-4">
            <p className="text-sm font-medium">Add employee</p>
            <div className="grid grid-cols-2 gap-2">
              <Input placeholder="First name" value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} />
              <Input placeholder="Last name" value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} />
            </div>
            <Input placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
            <Input placeholder="Phone" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
            <Input placeholder="Position" value={f.position} onChange={(e) => setF({ ...f, position: e.target.value })} />
            <Input placeholder="Department" value={f.departmentName} onChange={(e) => setF({ ...f, departmentName: e.target.value })} />
            <Input type="date" value={f.hireDate} onChange={(e) => setF({ ...f, hireDate: e.target.value })} />
            {perms.payrollWrite && <Input type="number" min="0" placeholder="Base salary" value={f.baseSalary} onChange={(e) => setF({ ...f, baseSalary: e.target.value })} />}
            <Button disabled={pending || !f.firstName || !f.lastName} onClick={() => run(() => createEmployee(f), "Employee added", () => setF(blank))}>Add employee</Button>
          </aside>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section>
          <h2 className="mb-2 text-sm font-medium">Leave requests</h2>
          {leaves.length === 0 ? <p className="text-sm text-muted-foreground">No leave requests.</p> : (
            <div className="divide-y rounded-xl border bg-card text-sm">
              {leaves.map((l) => (
                <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                  <div><p className="font-medium">{l.employee}</p><p className="text-xs text-muted-foreground">{l.range}{l.reason ? ` · ${l.reason}` : ""}</p></div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{l.status}</span>
                    {perms.leaveManage && l.status === "PENDING" && (
                      <>
                        <Button size="sm" disabled={pending} onClick={() => run(() => reviewLeave(l.id, "APPROVED"), "Approved")}>Approve</Button>
                        <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => reviewLeave(l.id, "REJECTED"), "Rejected")}>Reject</Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        {perms.leaveRequest && leaveEmployees.length > 0 && (
          <aside className="h-fit space-y-2 rounded-xl border bg-card p-4">
            <p className="text-sm font-medium">Request leave</p>
            <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={lv.employeeId} onChange={(e) => setLv({ ...lv, employeeId: e.target.value })}>
              {leaveEmployees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <Input type="date" value={lv.startDate} onChange={(e) => setLv({ ...lv, startDate: e.target.value })} />
              <Input type="date" value={lv.endDate} onChange={(e) => setLv({ ...lv, endDate: e.target.value })} />
            </div>
            <Input placeholder="Reason" value={lv.reason} onChange={(e) => setLv({ ...lv, reason: e.target.value })} />
            <Button disabled={pending} onClick={() => run(() => requestLeave(lv), "Leave requested")}>Submit</Button>
          </aside>
        )}
      </div>

      {perms.payrollRead && (
        <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
          <section>
            <h2 className="mb-2 text-sm font-medium">Payroll</h2>
            {payrolls.length === 0 ? <p className="text-sm text-muted-foreground">No payroll generated yet.</p> : (
              <div className="divide-y rounded-xl border bg-card text-sm">
                {payrolls.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                    <div><p className="font-medium">{p.employee} · {p.period}</p><p className="text-xs text-muted-foreground">Gross {p.gross} − deductions {p.deductions}</p></div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{p.net}</span>
                      <span className="text-xs text-muted-foreground">{p.status}</span>
                      {perms.payrollWrite && p.status !== "PAID" && <Button size="sm" disabled={pending} onClick={() => run(() => markPayrollPaid(p.id), "Marked as paid")}>Mark paid</Button>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
          {perms.payrollWrite && (
            <aside className="h-fit space-y-2 rounded-xl border bg-card p-4">
              <p className="text-sm font-medium">Generate payroll</p>
              <Input type="month" value={pr.period} onChange={(e) => setPr({ ...pr, period: e.target.value })} />
              <Input type="number" min="0" max="100" placeholder="Deductions %" value={pr.deductionsPercent} onChange={(e) => setPr({ ...pr, deductionsPercent: e.target.value })} />
              <Button disabled={pending} onClick={() => run(() => runPayroll(pr), "Payroll generated")}>Generate</Button>
              <p className="text-xs text-muted-foreground">Existing payroll for the period is never overwritten.</p>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
