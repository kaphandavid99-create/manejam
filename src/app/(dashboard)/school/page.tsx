import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowUpRight, BookOpenCheck, ClipboardList, GraduationCap, TrendingUp, UserCheck, Users, Wallet,
  type LucideIcon,
} from "lucide-react";
import { requireTenant } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/permissions";
import { getSchoolOverview } from "@/lib/services/dashboard";
import { formatDate, formatMoney } from "@/lib/utilities/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/dashboard/widgets";
import { DeckCard, DeckHero, HeroStat, MiniStat, QuickAction } from "@/components/dashboard/deck";
import {
  AttendanceTrendChart, ClassDistributionChart, CollectionTrendChart, MethodDonut, ScoreGauge,
} from "@/components/dashboard/school-charts";

export const metadata = { title: "School overview" };

function greeting(timeZone: string) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "numeric", hour12: false }).format(new Date()));
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function SchoolPage() {
  const { user, organization: org, organizationId, role } = await requireTenant();
  if (org.type !== "SCHOOL" && org.type !== "HYBRID") redirect("/dashboard");

  const can = (p: Parameters<typeof roleHasPermission>[1]) => roleHasPermission(role, p);
  const money = (v: string) => formatMoney(v, org.currency);
  const data = await getSchoolOverview(organizationId, org.timezone);
  const today = formatDate(new Date(), org.timezone, org.dateFormat);

  const showStudents = can("students:read");
  const showTeachers = can("teachers:read");
  const showAttendance = can("attendance:read");
  const showAcademics = can("academics:read") || can("exams:read");
  const showFees = can("fees:read");
  const showExams = can("exams:read");

  const attendanceSpark = data.attendance.trend.map((d) => d.present);
  const collectionSpark = data.fees.trend.map((d) => d.amount);

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="School command deck"
        title={
          <>
            {greeting(org.timezone)}, {user.firstName ?? "there"}
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
          </>
        }
        subtitle={
          <span className="inline-flex items-center gap-2">
            {today}
            {data.academicYear && (
              <span className="rounded-full bg-brand/25 px-2 py-0.5 text-[11px] font-semibold text-brand">
                {data.academicYear}
              </span>
            )}
          </span>
        }
        actions={
          <>
            {showAttendance && (
              <Button size="sm" className="gap-1.5" render={<Link href="/school/attendance" />}>
                <UserCheck className="size-4" /> Record attendance
              </Button>
            )}
            {can("students:write") && (
              <Button size="sm" variant="secondary" className="gap-1.5" render={<Link href="/school/students/new" />}>
                <GraduationCap className="size-4" /> Add student
              </Button>
            )}
            {showFees && can("fees:write") && (
              <Button size="sm" variant="outline" className="gap-1.5 border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white" render={<Link href="/school/fees" />}>
                <Wallet className="size-4" /> Collect fees
              </Button>
            )}
          </>
        }
        stats={
          <>
            {showStudents && (
              <HeroStat
                label="Active students"
                value={data.students.active.toLocaleString()}
                hint={`${data.students.newThisMonth} enrolled this month · ${data.students.total.toLocaleString()} total`}
              />
            )}
            {showTeachers && (
              <HeroStat
                label="Teaching staff"
                value={data.teachers.toLocaleString()}
                hint={`${data.classes} classes this year`}
              />
            )}
            {showAttendance && (
              <HeroStat
                label="Attendance today"
                value={data.attendance.rate === null ? "—" : `${data.attendance.rate}%`}
                hint={
                  data.attendance.marked
                    ? `${data.attendance.present} present · ${data.attendance.absent} absent · ${data.attendance.late} late`
                    : "Not recorded yet"
                }
                spark={attendanceSpark}
              />
            )}
            {showAcademics && (
              <HeroStat
                label="Avg. score"
                value={data.performance.avgScore === null ? "—" : `${data.performance.avgScore}%`}
                hint={data.performance.resultsCount ? `${data.performance.resultsCount.toLocaleString()} results recorded` : "No results yet"}
              />
            )}
          </>
        }
      >
        {showFees && (
          <div className="mt-5 grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 backdrop-blur-sm sm:grid-cols-3">
            <HeroStat
              label="Fees collected · month"
              value={money(data.fees.collectedThisMonth)}
              spark={collectionSpark}
              className="bg-[#0d1830]/80"
            />
            <HeroStat
              label="Outstanding"
              value={money(data.fees.outstanding)}
              hint={`${data.fees.debtors} unpaid accounts`}
              className="bg-[#0d1830]/80"
            />
            <div className="flex flex-wrap items-center gap-2 bg-[#0d1830]/80 p-4 sm:p-5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Quick actions</span>
              <div className="flex flex-wrap gap-1.5">
                <QuickAction href="/school/students">Students</QuickAction>
                <QuickAction href="/school/teachers">Teachers</QuickAction>
                <QuickAction href="/school/academics">Academics</QuickAction>
                <QuickAction href="/school/examinations">Exams</QuickAction>
                <QuickAction href="/school/fees">Fees</QuickAction>
                <QuickAction href="/reports">Reports</QuickAction>
              </div>
            </div>
          </div>
        )}
      </DeckHero>

      {/* ── Bento analytics grid ──────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-3">
        {showAttendance && (
          <DeckCard
            index="01 / Attendance"
            title="Attendance pulse"
            subtitle="Last 14 days · present vs absent"
            action={
              <Badge variant="secondary" className="tabular-nums">
                {data.attendance.rate === null ? "—" : `${data.attendance.rate}% today`}
              </Badge>
            }
            className="lg:col-span-2"
          >
            <AttendanceTrendChart data={data.attendance.trend} />
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
              {[
                { label: "Present", value: data.attendance.present },
                { label: "Absent", value: data.attendance.absent },
                { label: "Late", value: data.attendance.late },
                { label: "Excused", value: data.attendance.excused },
                { label: "Marked", value: data.attendance.marked },
              ].map((s) => (
                <MiniStat key={s.label} label={s.label} value={s.value.toLocaleString()} />
              ))}
            </div>
          </DeckCard>
        )}

        {showStudents && (
          <DeckCard
            index="02 / Enrolment"
            title="Students by class"
            subtitle={`${data.academicYear ?? "Current year"} · ${data.students.total.toLocaleString()} total`}
            action={
              <Button variant="ghost" size="sm" className="gap-1" render={<Link href="/school/students" />}>
                Manage <ArrowUpRight className="size-3.5" />
              </Button>
            }
            className={showAttendance ? "" : "lg:col-span-3"}
          >
            {data.classDistribution.length === 0 ? (
              <Empty>No enrolments yet.</Empty>
            ) : (
              <ClassDistributionChart data={data.classDistribution} />
            )}
          </DeckCard>
        )}

        {showAcademics && (
          <DeckCard
            index="03 / Academics"
            title="Performance spectrum"
            subtitle="Score distribution across recorded results"
            action={
              <Button variant="ghost" size="sm" className="gap-1" render={<Link href="/school/examinations" />}>
                Exams <ArrowUpRight className="size-3.5" />
              </Button>
            }
            className={showFees ? "" : "lg:col-span-3"}
          >
            {data.performance.avgScore === null ? (
              <Empty>No examination results recorded yet.</Empty>
            ) : (
              <div className="space-y-5">
                <ScoreGauge value={data.performance.avgScore} />
                <ul className="space-y-2.5">
                  {data.performance.bands.map((b) => {
                    const max = Math.max(...data.performance.bands.map((x) => x.count), 1);
                    return (
                      <li key={b.label} className="grid grid-cols-[4.5rem_1fr_2.5rem] items-center gap-3 text-xs">
                        <span className="text-muted-foreground">{b.label}</span>
                        <span className="h-2 overflow-hidden rounded-full bg-muted">
                          <span className={`block h-full rounded-full ${b.color}`} style={{ width: `${(b.count / max) * 100}%` }} />
                        </span>
                        <span className="text-right font-medium tabular-nums">{b.count}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </DeckCard>
        )}

        {showFees && (
          <DeckCard
            index="04 / Finance"
            title="Fee collection"
            subtitle="Collections over the last 6 months"
            action={
              <Button variant="ghost" size="sm" className="gap-1" render={<Link href="/school/fees" />}>
                Manage <ArrowUpRight className="size-3.5" />
              </Button>
            }
            className={showAcademics ? "lg:col-span-2" : "lg:col-span-3"}
          >
            <div className="mb-4 grid grid-cols-3 gap-3">
              {[
                { label: "Collected this month", value: money(data.fees.collectedThisMonth) },
                { label: "Outstanding", value: money(data.fees.outstanding), warn: true },
                { label: "Unpaid accounts", value: data.fees.debtors.toLocaleString() },
              ].map((s) => (
                <div key={s.label} className="rounded-xl bg-muted/60 px-3 py-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{s.label}</p>
                  <p className={`mt-1 text-base font-semibold tabular-nums ${"warn" in s && s.warn ? "text-destructive" : ""}`}>{s.value}</p>
                </div>
              ))}
            </div>
            <div className="grid gap-6 md:grid-cols-2 md:items-center">
              <CollectionTrendChart data={data.fees.trend} />
              {data.fees.methods.length === 0 ? (
                <Empty>No payments recorded this month.</Empty>
              ) : (
                <MethodDonut data={data.fees.methods} />
              )}
            </div>
          </DeckCard>
        )}

        {showExams && (
          <DeckCard
            index="05 / Schedule"
            title="Upcoming examinations"
            action={
              <Button variant="ghost" size="sm" className="gap-1" render={<Link href="/school/examinations" />}>
                View all <ArrowUpRight className="size-3.5" />
              </Button>
            }
          >
            {data.examinations.length === 0 ? <Empty>No upcoming examinations.</Empty> : (
              <ul className="divide-y">
                {data.examinations.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{e.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {e.class.name}{e.term ? ` · ${e.term.name}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                      {e.startDate ? formatDate(e.startDate, org.timezone, org.dateFormat) : "Date TBD"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </DeckCard>
        )}

        {showFees && (
          <DeckCard
            index="06 / Revenue"
            title="Recent payments"
            action={
              <Button variant="ghost" size="sm" className="gap-1" render={<Link href="/school/fees" />}>
                View all <ArrowUpRight className="size-3.5" />
              </Button>
            }
          >
            {data.recentPayments.length === 0 ? <Empty>No payments recorded yet.</Empty> : (
              <ul className="divide-y">
                {data.recentPayments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{p.student}</p>
                      <p className="text-xs text-muted-foreground">
                        {p.receipt} · {formatDate(p.paidAt, org.timezone, org.dateFormat)}
                      </p>
                    </div>
                    <span className="shrink-0 font-medium tabular-nums">{money(p.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </DeckCard>
        )}

        {(showStudents || showAcademics || showFees) && (
          <DeckCard
            index="07 / Notices"
            title="Announcements"
            action={
              <Button variant="ghost" size="sm" className="gap-1" render={<Link href="/help" />}>
                Help <ArrowUpRight className="size-3.5" />
              </Button>
            }
          >
            {data.announcements.length === 0 ? <Empty>No announcements yet.</Empty> : (
              <ul className="space-y-3">
                {data.announcements.map((a) => (
                  <li key={a.id} className="border-l-2 border-brand/50 pl-3">
                    <p className="text-sm font-medium leading-snug">{a.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{a.body}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {formatDate(a.publishedAt, org.timezone, org.dateFormat)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </DeckCard>
        )}
      </div>

      {/* ── Module shortcuts ──────────────────────────────── */}
      <DeckCard index="08 / Manage" title="School management" subtitle="Jump to any module">
        <div className="flex flex-wrap gap-2">
          {([
            ["Students", "/school/students", GraduationCap, showStudents],
            ["Teachers", "/school/teachers", Users, showTeachers],
            ["Academics", "/school/academics", BookOpenCheck, showAcademics],
            ["Attendance", "/school/attendance", UserCheck, showAttendance],
            ["Examinations", "/school/examinations", ClipboardList, showExams],
            ["Fees", "/school/fees", Wallet, showFees],
            ["Reports", "/reports", TrendingUp, can("reports:read")],
          ] as [string, string, LucideIcon, boolean][]).filter(([, , , ok]) => ok).map(([label, href, Icon]) => (
            <Link
              key={href}
              href={href}
              className="group inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors hover:border-brand/50 hover:bg-brand/5"
            >
              <Icon className="size-4 text-brand" />
              {label}
              <ArrowUpRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          ))}
        </div>
      </DeckCard>
    </div>
  );
}
