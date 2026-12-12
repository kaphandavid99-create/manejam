import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { roleHasPermission } from "@/lib/permissions";
import { todayInZone } from "@/lib/actions";
import { formatDate, formatMoney } from "@/lib/utilities/format";
import { BusinessScene } from "@/components/three-scenes";
import { DeckCard, DeckHero, HeroStat, MiniStat, QuickAction } from "@/components/dashboard/deck";
import { EmployeesManager } from "@/components/business/employees-manager";

export const metadata = { title: "Employees" };

export default async function EmployeesPage() {
  const { user, organization: org, organizationId, role } = await requireTenant("employees:read");
  const has = (p: Parameters<typeof roleHasPermission>[1]) => roleHasPermission(role, p);
  const payrollRead = has("payroll:read");
  const leaveManage = has("leave:manage");
  const money = (v: { toString(): string }) => formatMoney(v.toString(), org.currency);
  const d = (x: Date) => formatDate(x, "UTC", org.dateFormat);

  const [employees, leaves, payrolls, headcount, activeCount, deptCount, pendingLeave] = await Promise.all([
    db.employee.findMany({ where: { organizationId, deletedAt: null }, orderBy: { lastName: "asc" }, include: { department: { select: { name: true } } }, take: 500 }),
    db.leaveRequest.findMany({
      where: { organizationId, ...(leaveManage ? {} : { employee: { userId: user.id } }) },
      orderBy: { createdAt: "desc" }, take: 50, include: { employee: { select: { firstName: true, lastName: true } } },
    }),
    payrollRead ? db.payroll.findMany({ where: { organizationId }, orderBy: [{ period: "desc" }, { createdAt: "desc" }], take: 100, include: { employee: { select: { firstName: true, lastName: true } } } }) : [],
    db.employee.count({ where: { organizationId, deletedAt: null } }),
    db.employee.count({ where: { organizationId, deletedAt: null, isActive: true } }),
    db.department.count({ where: { organizationId } }),
    db.leaveRequest.count({
      where: { organizationId, status: "PENDING", ...(leaveManage ? {} : { employee: { userId: user.id } }) },
    }),
  ]);
  const own = leaveManage ? employees : employees.filter((e) => e.userId === user.id);

  const leaveByStatus = leaves.reduce<Record<string, number>>((acc, l) => {
    acc[l.status] = (acc[l.status] ?? 0) + 1;
    return acc;
  }, {});
  const departments = new Set(employees.map((e) => e.department?.name).filter(Boolean)).size;

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="Business command deck"
        title={
          <>
            Employees
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
          </>
        }
        subtitle="Headcount, departments, leave requests and payroll records."
        stats={
          <>
            <HeroStat label="Total employees" value={headcount.toLocaleString()} hint={`${activeCount.toLocaleString()} active`} />
            <HeroStat label="Pending leave" value={pendingLeave.toLocaleString()} hint={leaveManage ? "Awaiting review" : "Your requests awaiting review"} />
            <HeroStat label="Departments" value={deptCount.toLocaleString()} hint={`${departments.toLocaleString()} staffed`} />
            <HeroStat
              label="Payroll records"
              value={payrolls.length.toLocaleString()}
              hint={payrollRead ? "Latest 100 shown" : "Restricted — payroll:read required"}
            />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          <QuickAction href="/business/expenses">Expenses</QuickAction>
          <QuickAction href="/business/finance">Finance</QuickAction>
          <QuickAction href="/business/products">Products</QuickAction>
        </div>
      </DeckHero>

      <BusinessScene className="h-28 w-full overflow-hidden rounded-2xl border bg-gradient-to-r from-accent/60 via-transparent to-transparent sm:h-32" />

      {/* ── Bento analytics ───────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-3">
        <DeckCard index="01 / Headcount" title="Workforce" subtitle={`${activeCount.toLocaleString()} active of ${headcount.toLocaleString()}`}>
          <div className="grid grid-cols-2 gap-2">
            <MiniStat label="Total" value={headcount.toLocaleString()} />
            <MiniStat label="Active" value={activeCount.toLocaleString()} tone="good" />
            <MiniStat label="Departments" value={deptCount.toLocaleString()} />
            <MiniStat label="Recent leave" value={leaves.length.toLocaleString()} />
          </div>
        </DeckCard>

        <DeckCard index="02 / Leave" title="Leave pipeline" subtitle="Most recent 50 requests">
          {leaves.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No leave requests.</p>
          ) : (
            <ul className="space-y-3">
              {(["PENDING", "APPROVED", "REJECTED"] as const).map((s) => (
                <li key={s} className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-muted-foreground">{s.charAt(0) + s.slice(1).toLowerCase()}</span>
                  <span className="font-semibold tabular-nums">{leaveByStatus[s] ?? 0}</span>
                </li>
              ))}
            </ul>
          )}
        </DeckCard>

        <DeckCard index="03 / Payroll" title="Compensation" subtitle={payrollRead ? "Payroll visibility enabled" : "Restricted"}>
          {payrollRead ? (
            <div className="grid grid-cols-2 gap-2">
              <MiniStat label="Records" value={payrolls.length.toLocaleString()} />
              <MiniStat label="Paid" value={payrolls.filter((p) => p.status === "PAID").length.toLocaleString()} tone="good" />
              <MiniStat label="Draft" value={payrolls.filter((p) => p.status !== "PAID").length.toLocaleString()} />
              <MiniStat label="Latest period" value={payrolls[0]?.period ?? "—"} />
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">Salary and payroll data require the payroll:read permission.</p>
          )}
        </DeckCard>
      </div>

      {/* ── People manager ────────────────────────────────── */}
      <DeckCard
        index="04 / Roster"
        title="Employee roster"
        subtitle={`${headcount.toLocaleString()} employee${headcount === 1 ? "" : "s"}`}
        bodyClassName="p-0"
      >
        <EmployeesManager
          today={todayInZone(org.timezone).toISOString().slice(0, 10)}
          perms={{ write: has("employees:write"), payrollRead, payrollWrite: has("payroll:write"), leaveRequest: has("leave:request"), leaveManage }}
          employees={employees.map((e) => ({
            id: e.id, name: `${e.firstName} ${e.lastName}`, position: e.position ?? "", department: e.department?.name ?? "",
            salary: payrollRead ? money(e.baseSalary) : null,
          }))}
          leaveEmployees={own.map((e) => ({ id: e.id, name: `${e.firstName} ${e.lastName}` }))}
          leaves={leaves.map((l) => ({ id: l.id, employee: `${l.employee.firstName} ${l.employee.lastName}`, range: `${d(l.startDate)} → ${d(l.endDate)}`, reason: l.reason ?? "", status: l.status }))}
          payrolls={payrolls.map((p) => ({ id: p.id, employee: `${p.employee.firstName} ${p.employee.lastName}`, period: p.period, gross: money(p.gross), deductions: money(p.deductions), net: money(p.net), status: p.status }))}
        />
      </DeckCard>
    </div>
  );
}

