import Link from "next/link";
import { GraduationCap, UserCheck } from "lucide-react";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { roleHasPermission } from "@/lib/permissions";
import { todayInZone } from "@/lib/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AttendanceSheet } from "@/components/school/attendance-sheet";
import { SchoolScene } from "@/components/three-scenes";
import { DeckCard, DeckHero, HeroStat, MiniStat, QuickAction } from "@/components/dashboard/deck";
import { AttendanceTrendChart } from "@/components/dashboard/school-charts";

export const metadata = { title: "Attendance" };

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ classId?: string; date?: string }> }) {
  const { organization: org, organizationId, role } = await requireTenant("attendance:read");
  const sp = await searchParams;
  const can = (p: Parameters<typeof roleHasPermission>[1]) => roleHasPermission(role, p);
  const todayDate = todayInZone(org.timezone);
  const today = todayDate.toISOString().slice(0, 10);
  const date = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : today;
  const days14 = Array.from({ length: 14 }, (_, i) => new Date(todayDate.getTime() - (13 - i) * 86_400_000));
  const utcKey = (d: Date) => d.toISOString().slice(0, 10);

  const [classes, year, todayAtt, dayAtt] = await Promise.all([
    db.schoolClass.findMany({ where: { organizationId, deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.academicYear.findFirst({ where: { organizationId, isCurrent: true }, select: { id: true } }),
    db.attendance.groupBy({ by: ["status"], where: { organizationId, date: todayDate }, _count: true }),
    db.attendance.groupBy({ by: ["date", "status"], where: { organizationId, date: { gte: days14[0] } }, _count: true }),
  ]);
  const klass = classes.find((c) => c.id === sp.classId);

  const students = klass && year
    ? await db.enrollment.findMany({
        where: { organizationId, classId: klass.id, academicYearId: year.id, student: { status: "ACTIVE", deletedAt: null } },
        orderBy: { student: { lastName: "asc" } },
        select: { student: { select: { id: true, firstName: true, lastName: true, admissionNumber: true } } },
      })
    : [];
  const existing = klass && students.length
    ? await db.attendance.findMany({ where: { organizationId, classId: klass.id, date: new Date(`${date}T00:00:00.000Z`) }, select: { studentId: true, status: true, updatedAt: true } })
    : [];

  const tCount = (s: string) => todayAtt.find((a) => a.status === s)?._count ?? 0;
  const markedToday = todayAtt.reduce((n, a) => n + a._count, 0);
  const presentToday = tCount("PRESENT") + tCount("LATE");
  const absentToday = tCount("ABSENT");
  const lateToday = tCount("LATE");
  const excusedToday = tCount("EXCUSED");
  const rateToday = markedToday ? Math.round((presentToday / markedToday) * 100) : null;
  const records14 = dayAtt.reduce((n, a) => n + a._count, 0);

  const trend = days14.map((d) => {
    const rows = dayAtt.filter((r) => utcKey(r.date) === utcKey(d));
    const n = (s: string) => rows.filter((r) => r.status === s).reduce((a, r) => a + r._count, 0);
    const present = n("PRESENT") + n("LATE");
    const absent = n("ABSENT");
    const total = present + absent + n("EXCUSED");
    return {
      label: `${d.getUTCDate()}/${d.getUTCMonth() + 1}`,
      present: total ? Math.round((present / total) * 100) : 0,
      absent: total ? Math.round((absent / total) * 100) : 0,
    };
  });
  const rateSpark = trend.map((t) => t.present);

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="School command deck"
        title={
          <>
            Attendance
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
          </>
        }
        subtitle={
          <span className="inline-flex items-center gap-2">
            Daily class registers and attendance trends
            {klass && (
              <span className="rounded-full bg-brand/25 px-2 py-0.5 text-[11px] font-semibold text-brand">
                {klass.name} · {date}
              </span>
            )}
          </span>
        }
        actions={
          <>
            {!year && can("academics:write") && (
              <Button size="sm" variant="secondary" className="gap-1.5" render={<Link href="/school/academics" />}>
                <GraduationCap className="size-4" /> Set academic year
              </Button>
            )}
            {can("students:read") && (
              <Button size="sm" className="gap-1.5" render={<Link href="/school/students" />}>
                <UserCheck className="size-4" /> Students
              </Button>
            )}
          </>
        }
        stats={
          <>
            <HeroStat
              label="Attendance today"
              value={rateToday === null ? "—" : `${rateToday}%`}
              hint={
                markedToday
                  ? `${presentToday} present · ${absentToday} absent · ${lateToday} late`
                  : "Not recorded yet"
              }
              spark={rateSpark}
            />
            <HeroStat
              label="Marked today"
              value={markedToday.toLocaleString()}
              hint={`${classes.length.toLocaleString()} classes on roll`}
            />
            <HeroStat
              label="Present today"
              value={presentToday.toLocaleString()}
              hint={excusedToday ? `${excusedToday} excused` : "incl. late arrivals"}
            />
            <HeroStat
              label="Records · 14 days"
              value={records14.toLocaleString()}
              hint="attendance entries logged"
            />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          {can("students:read") && <QuickAction href="/school/students">Students</QuickAction>}
          {can("teachers:read") && <QuickAction href="/school/teachers">Teachers</QuickAction>}
          {can("academics:read") && <QuickAction href="/school/academics">Academics</QuickAction>}
          <QuickAction href="/school/attendance">Attendance</QuickAction>
          {can("exams:read") && <QuickAction href="/school/examinations">Examinations</QuickAction>}
          {can("fees:read") && <QuickAction href="/school/fees">Fees</QuickAction>}
        </div>
      </DeckHero>

      <SchoolScene className="h-28 w-full overflow-hidden rounded-2xl border bg-gradient-to-r from-accent/60 via-transparent to-transparent sm:h-32" />

      {/* ── Bento analytics ───────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-3">
        <DeckCard
          index="01 / Pulse"
          title="Attendance trend"
          subtitle="Last 14 days · present vs absent"
          action={
            <Badge variant="secondary" className="tabular-nums">
              {rateToday === null ? "—" : `${rateToday}% today`}
            </Badge>
          }
          className="lg:col-span-2"
        >
          <AttendanceTrendChart data={trend} />
        </DeckCard>

        <DeckCard index="02 / Today" title="Today's breakdown" subtitle="Recorded so far">
          <div className="grid grid-cols-2 gap-3">
            <MiniStat label="Present" value={presentToday.toLocaleString()} tone="good" />
            <MiniStat label="Absent" value={absentToday.toLocaleString()} tone={absentToday > 0 ? "warn" : "default"} />
            <MiniStat label="Late" value={lateToday.toLocaleString()} />
            <MiniStat label="Excused" value={excusedToday.toLocaleString()} />
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            {markedToday ? `${markedToday.toLocaleString()} records marked across all classes.` : "No attendance recorded yet today."}
          </p>
        </DeckCard>
      </div>

      {/* ── Class register ────────────────────────────────── */}
      <DeckCard
        index="03 / Register"
        title="Class register"
        subtitle={klass ? `${klass.name} · ${date}` : "Pick a class and date to load the register"}
        bodyClassName="p-0"
      >
        <form action="/school/attendance" className="flex flex-wrap gap-2 border-b p-4">
          <select name="classId" defaultValue={klass?.id ?? ""} className="h-9 rounded-lg border bg-transparent px-3 text-sm">
            <option value="">Select class</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <Input type="date" name="date" defaultValue={date} max={today} className="w-auto" />
          <Button type="submit" variant="secondary">Load</Button>
        </form>

        {!year ? (
          <p className="p-10 text-center text-sm text-muted-foreground">Set a current academic year in Academics first.</p>
        ) : !klass ? (
          <p className="p-10 text-center text-sm text-muted-foreground">Choose a class and date to take attendance.</p>
        ) : students.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">No active students are enrolled in {klass.name} for the current year.</p>
        ) : (
          <div className="p-4">
            <AttendanceSheet
              key={`${klass.id}-${date}`}
              classId={klass.id}
              date={date}
              canWrite={can("attendance:write")}
              students={students.map(({ student: s }) => {
                const row = existing.find((e) => e.studentId === s.id);
                return {
                  id: s.id, name: `${s.lastName} ${s.firstName}`, admissionNumber: s.admissionNumber,
                  status: row?.status ?? null,
                  baseUpdatedAt: row?.updatedAt.toISOString() ?? null,
                };
              })}
            />
          </div>
        )}
      </DeckCard>
    </div>
  );
}
