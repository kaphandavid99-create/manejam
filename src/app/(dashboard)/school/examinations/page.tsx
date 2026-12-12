import Link from "next/link";
import { ArrowUpRight, GraduationCap, UserCheck } from "lucide-react";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { roleHasPermission } from "@/lib/permissions";
import { formatDate } from "@/lib/utilities/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ExamForm } from "@/components/school/exam-forms";
import { SchoolScene } from "@/components/three-scenes";
import { DeckCard, DeckHero, HeroStat, MiniStat, QuickAction } from "@/components/dashboard/deck";

export const metadata = { title: "Examinations" };

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default async function ExaminationsPage() {
  const { organization: org, organizationId, role } = await requireTenant("exams:read");
  const can = (p: Parameters<typeof roleHasPermission>[1]) => roleHasPermission(role, p);
  const canWrite = can("exams:write");
  const now = new Date();
  const days14 = Array.from({ length: 14 }, (_, i) => new Date(now.getTime() - (13 - i) * 86_400_000));

  const [exams, total, years, terms, subjects, classRows, byClass, examSubjectCount, resultCount, upcomingCount, recentDates] = await Promise.all([
    db.examination.findMany({
      where: { organizationId }, orderBy: { createdAt: "desc" }, take: 50,
      include: { class: { select: { name: true } }, academicYear: { select: { name: true } }, term: { select: { name: true } }, _count: { select: { subjects: true } } },
    }),
    db.examination.count({ where: { organizationId } }),
    canWrite ? db.academicYear.findMany({ where: { organizationId }, orderBy: { startDate: "desc" }, select: { id: true, name: true } }) : [],
    canWrite ? db.term.findMany({ where: { organizationId }, select: { id: true, name: true, academicYearId: true } }) : [],
    canWrite ? db.subject.findMany({ where: { organizationId }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : [],
    db.schoolClass.findMany({ where: { organizationId, deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.examination.groupBy({ by: ["classId"], where: { organizationId }, _count: true }),
    db.examinationSubject.count({ where: { organizationId } }),
    db.studentResult.count({ where: { organizationId } }),
    db.examination.count({ where: { organizationId, OR: [{ endDate: { gte: now } }, { endDate: null }] } }),
    db.examination.findMany({ where: { organizationId, createdAt: { gte: days14[0] } }, select: { createdAt: true } }),
  ]);
  const classes = classRows;

  const className = new Map(classRows.map((c) => [c.id, c.name]));
  const byClassRows = byClass
    .map((b) => ({ name: className.get(b.classId) ?? "Unknown", count: b._count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
  const maxClassCount = Math.max(...byClassRows.map((r) => r.count), 1);

  const createdSpark = days14.map((d) => {
    const k = dayKey(d);
    return recentDates.filter((r) => dayKey(r.createdAt) === k).length;
  });

  const scheduled = [...exams]
    .filter((e) => !e.endDate || e.endDate >= now)
    .sort((a, b) => (a.startDate?.getTime() ?? Infinity) - (b.startDate?.getTime() ?? Infinity))
    .slice(0, 6);

  const fmtRange = (e: (typeof exams)[number]) => {
    if (!e.startDate && !e.endDate) return "Date TBD";
    const s = e.startDate ? formatDate(e.startDate, org.timezone, org.dateFormat) : "…";
    const en = e.endDate ? formatDate(e.endDate, org.timezone, org.dateFormat) : "…";
    return `${s} – ${en}`;
  };

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="School command deck"
        title={
          <>
            Examinations
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
          </>
        }
        subtitle="Set up exams per class, enter marks and publish report cards."
        actions={
          <>
            {can("attendance:read") && (
              <Button size="sm" variant="secondary" className="gap-1.5" render={<Link href="/school/attendance" />}>
                <UserCheck className="size-4" /> Attendance
              </Button>
            )}
            {can("students:read") && (
              <Button size="sm" className="gap-1.5" render={<Link href="/school/students" />}>
                <GraduationCap className="size-4" /> Students
              </Button>
            )}
          </>
        }
        stats={
          <>
            <HeroStat
              label="Examinations"
              value={total.toLocaleString()}
              hint={`${upcomingCount.toLocaleString()} upcoming or open`}
              spark={createdSpark}
            />
            <HeroStat
              label="Exam subjects"
              value={examSubjectCount.toLocaleString()}
              hint="configured across all exams"
            />
            <HeroStat
              label="Results recorded"
              value={resultCount.toLocaleString()}
              hint="marks entered to date"
            />
            <HeroStat
              label="Classes assessed"
              value={byClass.length.toLocaleString()}
              hint={`${classRows.length.toLocaleString()} classes on roll`}
            />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          {can("students:read") && <QuickAction href="/school/students">Students</QuickAction>}
          {can("teachers:read") && <QuickAction href="/school/teachers">Teachers</QuickAction>}
          {can("academics:read") && <QuickAction href="/school/academics">Academics</QuickAction>}
          {can("attendance:read") && <QuickAction href="/school/attendance">Attendance</QuickAction>}
          <QuickAction href="/school/examinations">Examinations</QuickAction>
          {can("fees:read") && <QuickAction href="/school/fees">Fees</QuickAction>}
        </div>
      </DeckHero>

      <SchoolScene className="h-28 w-full overflow-hidden rounded-2xl border bg-gradient-to-r from-accent/60 via-transparent to-transparent sm:h-32" />

      {/* ── Bento analytics ───────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-3">
        <DeckCard
          index="01 / Schedule"
          title="Upcoming examinations"
          subtitle="Open or scheduled exams, soonest first"
          action={
            <Button variant="ghost" size="sm" className="gap-1" render={<Link href="/school/examinations" />}>
              Registry <ArrowUpRight className="size-3.5" />
            </Button>
          }
          className="lg:col-span-2"
        >
          {scheduled.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No upcoming examinations.</p>
          ) : (
            <ul className="divide-y">
              {scheduled.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <Link href={`/school/examinations/${e.id}`} className="truncate font-medium hover:underline">{e.name}</Link>
                    <p className="text-xs text-muted-foreground">
                      {e.class.name}{e.term ? ` · ${e.term.name}` : ""} · {e.academicYear.name}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-xs tabular-nums text-muted-foreground">{fmtRange(e)}</span>
                    <Badge variant="secondary" className="tabular-nums">{e._count.subjects} subj.</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </DeckCard>

        <DeckCard index="02 / Coverage" title="Assessment coverage" subtitle="How exams are spread across the school">
          <div className="grid grid-cols-2 gap-3">
            <MiniStat label="Exam subjects" value={examSubjectCount.toLocaleString()} />
            <MiniStat label="Results entered" value={resultCount.toLocaleString()} />
            <MiniStat label="Upcoming" value={upcomingCount.toLocaleString()} />
            <MiniStat label="Classes assessed" value={byClass.length.toLocaleString()} />
          </div>
          {byClassRows.length > 0 && (
            <ul className="mt-4 space-y-2">
              {byClassRows.map((r) => (
                <li key={r.name} className="grid grid-cols-[4.5rem_1fr_2rem] items-center gap-3 text-xs">
                  <span className="truncate text-muted-foreground">{r.name}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-muted">
                    <span className="block h-full rounded-full bg-brand/70" style={{ width: `${(r.count / maxClassCount) * 100}%` }} />
                  </span>
                  <span className="text-right font-medium tabular-nums">{r.count}</span>
                </li>
              ))}
            </ul>
          )}
        </DeckCard>
      </div>

      {/* ── Registry + setup ──────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <DeckCard
          index="03 / Registry"
          title="All examinations"
          subtitle={`${total.toLocaleString()} exam${total === 1 ? "" : "s"} · showing latest ${exams.length}`}
          bodyClassName="p-0"
        >
          {exams.length === 0 ? (
            <p className="p-10 text-center text-sm text-muted-foreground">No examinations yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Examination</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead>Period</TableHead>
                    <TableHead className="text-right">Subjects</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {exams.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="font-medium">
                        <Link href={`/school/examinations/${e.id}`} className="hover:underline">{e.name}</Link>
                        <div className="text-xs font-normal text-muted-foreground">{e.academicYear.name}{e.term ? ` · ${e.term.name}` : ""}</div>
                      </TableCell>
                      <TableCell>{e.class.name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{fmtRange(e)}</TableCell>
                      <TableCell className="text-right tabular-nums">{e._count.subjects}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </DeckCard>

        {canWrite && (
          <DeckCard index="04 / Setup" title="New examination" subtitle="Create an exam for a class">
            <ExamForm years={years} terms={terms} classes={classes} subjects={subjects} />
          </DeckCard>
        )}
      </div>
    </div>
  );
}
