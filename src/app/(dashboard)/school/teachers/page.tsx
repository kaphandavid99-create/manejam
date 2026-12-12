import Link from "next/link";
import { ArrowUpRight, BookOpenCheck, GraduationCap } from "lucide-react";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { roleHasPermission } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { TeachersManager } from "@/components/school/teachers-manager";
import { SchoolScene } from "@/components/three-scenes";
import { DeckCard, DeckHero, HeroStat, MiniStat, QuickAction } from "@/components/dashboard/deck";

export const metadata = { title: "Teachers" };

export default async function TeachersPage() {
  const { organization: org, organizationId, role } = await requireTenant("teachers:read");
  const can = (p: Parameters<typeof roleHasPermission>[1]) => roleHasPermission(role, p);
  const canWrite = can("teachers:write");

  const [teachers, classTeacherCount] = await Promise.all([
    db.teacher.findMany({
      where: { organizationId, deletedAt: null },
      orderBy: [{ isActive: "desc" }, { lastName: "asc" }],
      include: { classSubjects: { include: { subject: { select: { name: true } }, class: { select: { name: true } } } } },
    }),
    db.schoolClass.count({ where: { organizationId, deletedAt: null, classTeacherId: { not: null } } }),
  ]);

  const activeTeachers = teachers.filter((t) => t.isActive);
  const totalAssignments = teachers.reduce((n, t) => n + t.classSubjects.length, 0);
  const subjectsCovered = new Set(teachers.flatMap((t) => t.classSubjects.map((c) => c.subject.name))).size;
  const workload = teachers
    .map((t) => ({ id: t.id, name: `${t.firstName} ${t.lastName}`, count: t.classSubjects.length, active: t.isActive }))
    .filter((t) => t.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
  const maxWorkload = Math.max(...workload.map((w) => w.count), 1);

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="School command deck"
        title={
          <>
            Teachers
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
          </>
        }
        subtitle="Staff records, subject assignments and class teacher roles."
        actions={
          <>
            {can("students:read") && (
              <Button size="sm" variant="secondary" className="gap-1.5" render={<Link href="/school/students" />}>
                <GraduationCap className="size-4" /> Students
              </Button>
            )}
            {can("academics:read") && (
              <Button size="sm" className="gap-1.5" render={<Link href="/school/academics" />}>
                <BookOpenCheck className="size-4" /> Academics
              </Button>
            )}
          </>
        }
        stats={
          <>
            <HeroStat
              label="Teaching staff"
              value={teachers.length.toLocaleString()}
              hint={`${activeTeachers.length.toLocaleString()} currently active`}
            />
            <HeroStat
              label="Subject assignments"
              value={totalAssignments.toLocaleString()}
              hint="class–subject links"
            />
            <HeroStat
              label="Subjects covered"
              value={subjectsCovered.toLocaleString()}
              hint="distinct subjects taught"
            />
            <HeroStat
              label="Class teachers"
              value={classTeacherCount.toLocaleString()}
              hint="classes with a designated teacher"
            />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          {can("students:read") && <QuickAction href="/school/students">Students</QuickAction>}
          <QuickAction href="/school/teachers">Teachers</QuickAction>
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
          index="01 / Workload"
          title="Heaviest assignments"
          subtitle="Teachers with the most class–subject links"
          action={
            can("academics:read") ? (
              <Button variant="ghost" size="sm" className="gap-1" render={<Link href="/school/academics" />}>
                Academics <ArrowUpRight className="size-3.5" />
              </Button>
            ) : undefined
          }
          className="lg:col-span-2"
        >
          {workload.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No subject assignments yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {workload.map((w) => (
                <li key={w.id} className="grid grid-cols-[10rem_1fr_2.5rem] items-center gap-3 text-xs">
                  <span className={`truncate ${w.active ? "text-foreground" : "text-muted-foreground line-through"}`}>{w.name}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-muted">
                    <span className="block h-full rounded-full bg-brand/70" style={{ width: `${(w.count / maxWorkload) * 100}%` }} />
                  </span>
                  <span className="text-right font-medium tabular-nums">{w.count}</span>
                </li>
              ))}
            </ul>
          )}
        </DeckCard>

        <DeckCard index="02 / Roster" title="Staff overview" subtitle="Headcount and coverage">
          <div className="grid grid-cols-2 gap-3">
            <MiniStat label="Total staff" value={teachers.length.toLocaleString()} />
            <MiniStat label="Active" value={activeTeachers.length.toLocaleString()} tone="good" />
            <MiniStat label="Assignments" value={totalAssignments.toLocaleString()} />
            <MiniStat label="Class teachers" value={classTeacherCount.toLocaleString()} />
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            {activeTeachers.length === teachers.length
              ? "All staff are currently active."
              : `${teachers.length - activeTeachers.length} staff member${teachers.length - activeTeachers.length === 1 ? "" : "s"} inactive.`}
          </p>
        </DeckCard>
      </div>

      {/* ── Directory ─────────────────────────────────────── */}
      <DeckCard
        index="03 / Directory"
        title="Teaching staff"
        subtitle={`${teachers.length} teacher${teachers.length === 1 ? "" : "s"} on record`}
        bodyClassName="p-0"
      >
        <div className="p-4">
          <TeachersManager
            canWrite={canWrite}
            teachers={teachers.map((t) => ({
              id: t.id, name: `${t.firstName} ${t.lastName}`, email: t.email, phone: t.phone, qualification: t.qualification, isActive: t.isActive,
              subjects: t.classSubjects.map((c) => `${c.subject.name} (${c.class.name})`),
            }))}
          />
        </div>
      </DeckCard>
    </div>
  );
}
