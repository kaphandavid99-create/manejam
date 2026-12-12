import Link from "next/link";
import { ArrowUpRight, GraduationCap } from "lucide-react";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { roleHasPermission } from "@/lib/permissions";
import { Prisma } from "@/generated/prisma/client";
import { StudentStatus } from "@/generated/prisma/enums";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StudentStatusSelect } from "@/components/school/student-status-select";
import { SchoolScene } from "@/components/three-scenes";
import { DeckCard, DeckHero, HeroStat, MiniStat, QuickAction } from "@/components/dashboard/deck";
import { ClassDistributionChart } from "@/components/dashboard/school-charts";

export const metadata = { title: "Students" };
const PAGE_SIZE = 25;

type Search = { q?: string; classId?: string; status?: string; page?: string };

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default async function StudentsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { organization: org, organizationId, role } = await requireTenant("students:read");
  const sp = await searchParams;
  const can = (p: Parameters<typeof roleHasPermission>[1]) => roleHasPermission(role, p);
  const canWrite = can("students:write");
  const q = sp.q?.trim().slice(0, 100) ?? "";
  const page = Math.max(1, Number(sp.page) || 1);
  const status = (Object.values(StudentStatus) as string[]).includes(sp.status ?? "") ? (sp.status as StudentStatus) : undefined;

  const where: Prisma.StudentWhereInput = {
    organizationId,
    deletedAt: null,
    ...(status ? { status } : {}),
    ...(sp.classId ? { enrollments: { some: { classId: sp.classId } } } : {}),
    ...(q
      ? { OR: [
          { firstName: { contains: q, mode: "insensitive" } },
          { lastName: { contains: q, mode: "insensitive" } },
          { admissionNumber: { contains: q, mode: "insensitive" } },
        ] }
      : {}),
  };

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const days14 = Array.from({ length: 14 }, (_, i) => new Date(now.getTime() - (13 - i) * 86_400_000));

  const [students, total, classes, activeCount, totalAll, newThisMonth, year, recentEnrolled] = await Promise.all([
    db.student.findMany({
      where, orderBy: [{ lastName: "asc" }, { firstName: "asc" }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      select: {
        id: true, admissionNumber: true, firstName: true, lastName: true, status: true, phone: true,
        enrollments: { orderBy: { createdAt: "desc" }, take: 1, select: { class: { select: { name: true } } } },
      },
    }),
    db.student.count({ where }),
    db.schoolClass.findMany({ where: { organizationId, deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.student.count({ where: { organizationId, deletedAt: null, status: "ACTIVE" } }),
    db.student.count({ where: { organizationId, deletedAt: null } }),
    db.student.count({ where: { organizationId, deletedAt: null, enrolledAt: { gte: monthStart } } }),
    db.academicYear.findFirst({ where: { organizationId, isCurrent: true }, select: { id: true, name: true } }),
    db.student.findMany({
      where: { organizationId, deletedAt: null, enrolledAt: { gte: days14[0] } },
      select: { enrolledAt: true },
    }),
  ]);

  const distRows = year
    ? await db.enrollment.groupBy({ by: ["classId"], where: { organizationId, academicYearId: year.id }, _count: true })
    : [];
  const classDistribution = classes
    .map((c) => ({ name: c.name, students: distRows.find((d) => d.classId === c.id)?._count ?? 0 }))
    .filter((c) => c.students > 0)
    .sort((a, b) => b.students - a.students)
    .slice(0, 8);

  const enrolSpark = days14.map((d) => {
    const k = dayKey(d);
    return recentEnrolled.filter((r) => dayKey(r.enrolledAt) === k).length;
  });

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (p: number) => `/school/students?${new URLSearchParams({ ...(q ? { q } : {}), ...(sp.classId ? { classId: sp.classId } : {}), ...(status ? { status } : {}), page: String(p) })}`;
  const select = "h-9 rounded-lg border bg-transparent px-3 text-sm";

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="School command deck"
        title={
          <>
            Students
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
          </>
        }
        subtitle={
          <span className="inline-flex items-center gap-2">
            Enrolment, class placement and student records
            {year && (
              <span className="rounded-full bg-brand/25 px-2 py-0.5 text-[11px] font-semibold text-brand">
                {year.name}
              </span>
            )}
          </span>
        }
        actions={
          canWrite ? (
            <Button size="sm" className="gap-1.5" render={<Link href="/school/students/new" />}>
              <GraduationCap className="size-4" /> Add student
            </Button>
          ) : undefined
        }
        stats={
          <>
            <HeroStat
              label="Active students"
              value={activeCount.toLocaleString()}
              hint={`${newThisMonth.toLocaleString()} enrolled this month`}
              spark={enrolSpark}
            />
            <HeroStat
              label="Total students"
              value={totalAll.toLocaleString()}
              hint="all records on file"
            />
            <HeroStat
              label="Classes"
              value={classes.length.toLocaleString()}
              hint={year ? `enrolment year: ${year.name}` : "no current year set"}
            />
            <HeroStat
              label="Matching filters"
              value={total.toLocaleString()}
              hint={q || sp.classId || status ? "refine search or filters" : "entire directory"}
            />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          <QuickAction href="/school/students">Students</QuickAction>
          {can("teachers:read") && <QuickAction href="/school/teachers">Teachers</QuickAction>}
          {can("academics:read") && <QuickAction href="/school/academics">Academics</QuickAction>}
          {can("attendance:read") && <QuickAction href="/school/attendance">Attendance</QuickAction>}
          {can("exams:read") && <QuickAction href="/school/examinations">Examinations</QuickAction>}
          {can("fees:read") && <QuickAction href="/school/fees">Fees</QuickAction>}
        </div>
      </DeckHero>

      <SchoolScene className="h-28 w-full overflow-hidden rounded-2xl border bg-gradient-to-r from-accent/60 via-transparent to-transparent sm:h-32" />

      {/* ── Bento analytics ───────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-3">
        <DeckCard
          index="01 / Enrolment"
          title="Students by class"
          subtitle={year ? `${year.name} · active enrolments` : "No current academic year"}
          action={
            can("academics:read") ? (
              <Button variant="ghost" size="sm" className="gap-1" render={<Link href="/school/academics" />}>
                Academics <ArrowUpRight className="size-3.5" />
              </Button>
            ) : undefined
          }
          className="lg:col-span-2"
        >
          {classDistribution.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No enrolments yet for the current year.</p>
          ) : (
            <ClassDistributionChart data={classDistribution} />
          )}
        </DeckCard>

        <DeckCard index="02 / Roster" title="Roster overview" subtitle="Directory at a glance">
          <div className="grid grid-cols-2 gap-3">
            <MiniStat label="Active" value={activeCount.toLocaleString()} tone="good" />
            <MiniStat label="Total records" value={totalAll.toLocaleString()} />
            <MiniStat label="This month" value={newThisMonth.toLocaleString()} />
            <MiniStat label="Classes" value={classes.length.toLocaleString()} />
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            {newThisMonth > 0 ? `${newThisMonth} student${newThisMonth === 1 ? "" : "s"} joined in the last 30 days.` : "No new enrolments this month."}
          </p>
        </DeckCard>
      </div>

      {/* ── Directory ─────────────────────────────────────── */}
      <DeckCard
        index="03 / Directory"
        title="Student directory"
        subtitle={`${total.toLocaleString()} student${total === 1 ? "" : "s"}`}
        action={
          canWrite ? (
            <Button size="sm" className="gap-1.5" render={<Link href="/school/students/new" />}>
              <GraduationCap className="size-4" /> Add student
            </Button>
          ) : undefined
        }
        bodyClassName="p-0"
      >
        <form className="flex flex-wrap gap-2 border-b p-4" action="/school/students">
          <Input name="q" defaultValue={q} placeholder="Search name or admission no." className="sm:max-w-xs" />
          <select name="classId" defaultValue={sp.classId ?? ""} className={select}>
            <option value="">All classes</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select name="status" defaultValue={status ?? ""} className={select}>
            <option value="">All statuses</option>{Object.values(StudentStatus).map((s) => <option key={s} value={s}>{s.toLowerCase()}</option>)}
          </select>
          <Button type="submit" variant="secondary">Filter</Button>
        </form>

        {students.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">
            {q || sp.classId || status ? "No students match your filters." : "No students yet. Add your first student to get started."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Admission no.</TableHead><TableHead>Name</TableHead><TableHead>Class</TableHead><TableHead>Phone</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {students.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono text-xs">{s.admissionNumber}</TableCell>
                    <TableCell className="font-medium"><Link href={`/school/students/${s.id}`} className="hover:underline">{s.lastName} {s.firstName}</Link></TableCell>
                    <TableCell>{s.enrollments[0]?.class.name ?? "—"}</TableCell>
                    <TableCell>{s.phone ?? "—"}</TableCell>
                    <TableCell>{canWrite ? <StudentStatusSelect id={s.id} status={s.status} /> : s.status.toLowerCase()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {pages > 1 && (
          <div className="flex items-center justify-between border-t px-5 py-3 text-sm">
            <span className="text-muted-foreground">Page {page} of {pages}</span>
            <div className="flex gap-2">
              {page > 1 && <Button variant="outline" size="sm" render={<Link href={href(page - 1)} />}>Previous</Button>}
              {page < pages && <Button variant="outline" size="sm" render={<Link href={href(page + 1)} />}>Next</Button>}
            </div>
          </div>
        )}
      </DeckCard>
    </div>
  );
}
