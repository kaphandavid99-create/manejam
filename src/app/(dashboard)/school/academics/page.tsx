import Link from "next/link";
import { ArrowUpRight, ClipboardList, UserCheck } from "lucide-react";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { roleHasPermission } from "@/lib/permissions";
import { formatDate } from "@/lib/utilities/format";
import { Button } from "@/components/ui/button";
import { AcademicsManager } from "@/components/school/academics-manager";
import { SubjectsManager } from "@/components/school/subjects-manager";
import { SchoolScene } from "@/components/three-scenes";
import { DeckCard, DeckHero, HeroStat, MiniStat, QuickAction } from "@/components/dashboard/deck";
import { ClassDistributionChart } from "@/components/dashboard/school-charts";

export const metadata = { title: "Academics" };

export default async function AcademicsPage() {
  const { organization: org, organizationId, role } = await requireTenant("academics:read");
  const fmt = (d: Date) => formatDate(d, "UTC", org.dateFormat);
  const can = (p: Parameters<typeof roleHasPermission>[1]) => roleHasPermission(role, p);

  let years, classes, counts, subjects, teachers, assignments;
  try {
    [years, classes, counts, subjects, teachers, assignments] = await Promise.all([
      db.academicYear.findMany({ where: { organizationId }, orderBy: { startDate: "desc" }, include: { terms: { orderBy: { startDate: "asc" } } } }),
      db.schoolClass.findMany({ where: { organizationId, deletedAt: null }, orderBy: [{ level: "asc" }, { name: "asc" }] }),
      db.enrollment.groupBy({ by: ["classId"], where: { organizationId, student: { status: "ACTIVE", deletedAt: null } }, _count: true }),
      db.subject.findMany({ where: { organizationId }, orderBy: { name: "asc" } }),
      db.teacher.findMany({ where: { organizationId, deletedAt: null, isActive: true }, orderBy: { lastName: "asc" }, select: { id: true, firstName: true, lastName: true } }),
      db.classSubject.findMany({
        where: { organizationId, class: { deletedAt: null } },
        select: { id: true, coefficient: true, class: { select: { name: true } }, subject: { select: { name: true } }, teacher: { select: { firstName: true, lastName: true } } },
        orderBy: [{ class: { name: "asc" } }, { subject: { name: "asc" } }],
      }),
    ]);
  } catch (err) {
    console.error("academics page error", err);
    throw err;
  }

  const canWrite = can("academics:write");
  const currentYear = years.find((y) => y.isCurrent);
  const enrolled = counts.reduce((n, c) => n + c._count, 0);
  const termCount = years.reduce((n, y) => n + y.terms.length, 0);
  const classDistribution = classes
    .map((c) => ({ name: c.name, students: counts.find((x) => x.classId === c.id)?._count ?? 0 }))
    .filter((c) => c.students > 0)
    .sort((a, b) => b.students - a.students)
    .slice(0, 8);

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="School command deck"
        title={
          <>
            Academics
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
          </>
        }
        subtitle={
          <span className="inline-flex items-center gap-2">
            Years, terms, classes, subjects and teacher assignments
            {currentYear && (
              <span className="rounded-full bg-brand/25 px-2 py-0.5 text-[11px] font-semibold text-brand">
                {currentYear.name}
              </span>
            )}
          </span>
        }
        actions={
          <>
            {can("attendance:read") && (
              <Button size="sm" variant="secondary" className="gap-1.5" render={<Link href="/school/attendance" />}>
                <UserCheck className="size-4" /> Attendance
              </Button>
            )}
            {can("exams:read") && (
              <Button size="sm" className="gap-1.5" render={<Link href="/school/examinations" />}>
                <ClipboardList className="size-4" /> Examinations
              </Button>
            )}
          </>
        }
        stats={
          <>
            <HeroStat
              label="Academic years"
              value={years.length.toLocaleString()}
              hint={currentYear ? `Current: ${currentYear.name}` : "No current year set"}
            />
            <HeroStat
              label="Classes"
              value={classes.length.toLocaleString()}
              hint={`${enrolled.toLocaleString()} active enrolments`}
            />
            <HeroStat
              label="Subjects"
              value={subjects.length.toLocaleString()}
              hint={`${assignments.length.toLocaleString()} class assignments`}
            />
            <HeroStat
              label="Terms"
              value={termCount.toLocaleString()}
              hint={`${teachers.length.toLocaleString()} teaching staff`}
            />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          {can("students:read") && <QuickAction href="/school/students">Students</QuickAction>}
          {can("teachers:read") && <QuickAction href="/school/teachers">Teachers</QuickAction>}
          <QuickAction href="/school/academics">Academics</QuickAction>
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
          subtitle="Active enrolments per class"
          action={
            can("students:read") ? (
              <Button variant="ghost" size="sm" className="gap-1" render={<Link href="/school/students" />}>
                Manage <ArrowUpRight className="size-3.5" />
              </Button>
            ) : undefined
          }
          className="lg:col-span-2"
        >
          {classDistribution.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No active enrolments yet.</p>
          ) : (
            <ClassDistributionChart data={classDistribution} />
          )}
        </DeckCard>

        <DeckCard index="02 / Overview" title="Structure at a glance" subtitle="Subjects, assignments and staff">
          <div className="grid grid-cols-2 gap-3">
            <MiniStat label="Subjects" value={subjects.length.toLocaleString()} />
            <MiniStat label="Assignments" value={assignments.length.toLocaleString()} />
            <MiniStat label="Classes" value={classes.length.toLocaleString()} />
            <MiniStat label="Teaching staff" value={teachers.length.toLocaleString()} />
          </div>
          {currentYear && (
            <p className="mt-4 text-xs text-muted-foreground">
              Current year <span className="font-medium text-foreground">{currentYear.name}</span>
              {currentYear.terms.length > 0 && ` · ${currentYear.terms.length} term${currentYear.terms.length === 1 ? "" : "s"}`}
            </p>
          )}
        </DeckCard>
      </div>

      {/* ── Management ────────────────────────────────────── */}
      <DeckCard
        index="03 / Structure"
        title="Years, terms & classes"
        subtitle="Academic calendar and class setup"
      >
        <AcademicsManager
          canWrite={canWrite}
          years={years.map((y) => ({
            id: y.id, name: y.name, isCurrent: y.isCurrent, range: `${fmt(y.startDate)} – ${fmt(y.endDate)}`,
            terms: y.terms.map((t) => ({ id: t.id, name: t.name, range: `${fmt(t.startDate)} – ${fmt(t.endDate)}` })),
          }))}
          classes={classes.map((c) => ({ id: c.id, name: c.name, level: c.level, capacity: c.capacity, students: counts.find((x) => x.classId === c.id)?._count ?? 0 }))}
        />
      </DeckCard>

      <DeckCard
        index="04 / Subjects"
        title="Subjects & assignments"
        subtitle="What is taught in each class, and by whom"
      >
        <SubjectsManager
          canWrite={canWrite}
          subjects={subjects.map((s) => ({ id: s.id, name: s.name, code: s.code }))}
          classes={classes.map((c) => ({ id: c.id, name: c.name }))}
          teachers={teachers.map((t) => ({ id: t.id, name: `${t.firstName} ${t.lastName}` }))}
          assignments={assignments.map((a) => ({
            id: a.id, className: a.class.name, subjectName: a.subject.name, coefficient: a.coefficient.toString(),
            teacherName: a.teacher ? `${a.teacher.firstName} ${a.teacher.lastName}` : null,
          }))}
        />
      </DeckCard>
    </div>
  );
}
