import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireTenant } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/permissions";
import { loadExamination } from "@/lib/services/report-card";
import { formatDate } from "@/lib/utilities/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MarksGrid } from "@/components/school/marks-grid";
import { DeleteExamButton } from "@/components/school/exam-forms";
import { DeckCard, DeckHero, HeroStat, MiniStat, QuickAction } from "@/components/dashboard/deck";

export const metadata = { title: "Examination" };

export default async function ExaminationPage({ params }: { params: Promise<{ id: string }> }) {
  const { organization: org, organizationId, role } = await requireTenant("exams:read");
  const { id } = await params;
  const data = await loadExamination(organizationId, id);
  if (!data) notFound();
  const { exam, students } = data;

  const canWriteResults = roleHasPermission(role, "results:write");
  const resultsEntered = students.reduce((n, s) => n + s.rows.filter((r) => r.score !== null).length, 0);
  const totalCells = students.length * exam.subjects.length;
  const averages = students.map((s) => s.average).filter((a): a is number => a !== null);
  const classAverage = averages.length ? Math.round(averages.reduce((a, b) => a + b, 0) / averages.length) : null;
  const topStudent = [...students].filter((s) => s.average !== null).sort((a, b) => (b.average ?? 0) - (a.average ?? 0))[0];
  const topAverage = topStudent?.average ?? null;
  const ranked = [...students].sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9));

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="Examination"
        title={
          <>
            {exam.name}
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
          </>
        }
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-2">
            {exam.class.name} · {exam.academicYear.name}{exam.term ? ` · ${exam.term.name}` : ""}
            {exam.startDate && (
              <span className="rounded-full bg-brand/25 px-2 py-0.5 text-[11px] font-semibold text-brand">
                {formatDate(exam.startDate, org.timezone, org.dateFormat)}
                {exam.endDate ? ` – ${formatDate(exam.endDate, org.timezone, org.dateFormat)}` : ""}
              </span>
            )}
          </span>
        }
        actions={
          <>
            <Button size="sm" variant="secondary" className="gap-1.5" render={<Link href="/school/examinations" />}>
              <ArrowLeft className="size-4" /> All exams
            </Button>
            {roleHasPermission(role, "exams:write") && <DeleteExamButton id={exam.id} />}
          </>
        }
        stats={
          <>
            <HeroStat
              label="Students"
              value={students.length.toLocaleString()}
              hint={`enrolled in ${exam.class.name}`}
            />
            <HeroStat
              label="Subjects"
              value={exam.subjects.length.toLocaleString()}
              hint="weighted by coefficient"
            />
            <HeroStat
              label="Results entered"
              value={resultsEntered.toLocaleString()}
              hint={totalCells ? `${Math.round((resultsEntered / totalCells) * 100)}% of mark cells` : "No mark cells"}
            />
            <HeroStat
              label="Class average"
              value={classAverage === null ? "—" : `${classAverage}%`}
              hint={topStudent ? `top: ${topStudent.lastName} ${topStudent.firstName}` : "no averages yet"}
            />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          <QuickAction href={`/school/examinations/${exam.id}`}>Overview</QuickAction>
          {students.length > 0 && <QuickAction href="#ranking">Class ranking</QuickAction>}
          <QuickAction href="/school/examinations">All exams</QuickAction>
          {roleHasPermission(role, "students:read") && <QuickAction href="/school/students">Students</QuickAction>}
        </div>
      </DeckHero>

      {students.length === 0 ? (
        <DeckCard index="01 / Register" title="No students" bodyClassName="p-0">
          <p className="p-10 text-center text-sm text-muted-foreground">No active students are enrolled in this class for the exam&apos;s academic year.</p>
        </DeckCard>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <DeckCard
              index="01 / Marks"
              title="Marks entry"
              subtitle={canWriteResults ? "Enter scores — saved marks update the ranking" : "Recorded scores"}
              className="lg:col-span-2"
            >
              <MarksGrid
                examinationId={exam.id}
                canWrite={canWriteResults}
                subjects={exam.subjects.map((s) => ({ id: s.id, name: s.subject.name, maxScore: Number(s.maxScore) }))}
                students={students.map((s) => ({
                  id: s.id, name: `${s.lastName} ${s.firstName}`,
                  scores: Object.fromEntries(s.rows.map((r) => [r.examSubjectId, r.score])),
                  versions: Object.fromEntries(s.rows.map((r) => [r.examSubjectId, r.updatedAt])),
                }))}
              />
            </DeckCard>

            <DeckCard index="02 / Subjects" title="Exam subjects" subtitle="Maximum score per subject">
              <ul className="divide-y">
                {exam.subjects.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="truncate font-medium">{s.subject.name}</span>
                    <Badge variant="secondary" className="tabular-nums">/{Number(s.maxScore)}</Badge>
                  </li>
                ))}
              </ul>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <MiniStat label="Top average" value={topAverage === null ? "—" : `${Math.round(topAverage)}%`} tone="good" />
                <MiniStat label="Class average" value={classAverage === null ? "—" : `${classAverage}%`} />
              </div>
            </DeckCard>
          </div>

          <DeckCard
            index="03 / Ranking"
            title="Class ranking"
            subtitle="Averages weighted by each subject's coefficient for this class. Saved marks update the ranking."
            bodyClassName="p-0"
          >
            <div id="ranking" className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Rank</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Average</TableHead>
                    <TableHead>Grade</TableHead>
                    <TableHead className="text-right">Report</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ranked.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="tabular-nums">{s.rank ?? "—"}</TableCell>
                      <TableCell className="font-medium">{s.lastName} {s.firstName}</TableCell>
                      <TableCell className="tabular-nums">{s.average === null ? "—" : `${s.average}%`}</TableCell>
                      <TableCell>{s.overall ? <Badge variant="secondary">{s.overall.grade}</Badge> : "—"}</TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" render={<Link href={`/school/examinations/${exam.id}/report/${s.id}`} />}>
                          Report card
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </DeckCard>
        </>
      )}
    </div>
  );
}
