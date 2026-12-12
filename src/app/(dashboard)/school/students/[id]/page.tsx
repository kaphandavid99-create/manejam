import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { roleHasPermission } from "@/lib/permissions";
import { formatDate, formatMoney } from "@/lib/utilities/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StudentEditForm } from "@/components/school/student-edit-form";
import { ImageUploader } from "@/components/forms/image-uploader";
import { DeckCard, DeckHero, HeroStat, MiniStat, QuickAction } from "@/components/dashboard/deck";

export const metadata = { title: "Student" };

export default async function StudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { organization: org, organizationId, role } = await requireTenant("students:read");
  const { id } = await params;
  const can = (p: Parameters<typeof roleHasPermission>[1]) => roleHasPermission(role, p);
  const canMedical = can("students:medical");
  const canWrite = can("students:write");

  const student = await db.student.findFirst({
    where: { id, organizationId, deletedAt: null },
    include: {
      guardians: { include: { guardian: true } },
      enrollments: { orderBy: { createdAt: "desc" }, take: 1, include: { class: { select: { name: true } }, academicYear: { select: { name: true } } } },
    },
  });
  if (!student) notFound();

  const [attendance, fees, resultRows] = await Promise.all([
    db.attendance.groupBy({ by: ["status"], where: { organizationId, studentId: id }, _count: true }),
    can("fees:read") ? db.studentFee.findMany({ where: { organizationId, studentId: id }, include: { feeStructure: { select: { name: true } } } }) : [],
    can("exams:read")
      ? db.studentResult.findMany({
          where: { organizationId, studentId: id },
          orderBy: { createdAt: "desc" },
          take: 10,
          include: { examinationSubject: { include: { subject: { select: { name: true } }, examination: { select: { id: true, name: true } } } } },
        })
      : [],
  ]);

  const attTotal = attendance.reduce((n, a) => n + a._count, 0);
  const attPresent = attendance.filter((a) => a.status === "PRESENT" || a.status === "LATE").reduce((n, a) => n + a._count, 0);
  const attRate = attTotal ? Math.round((attPresent / attTotal) * 100) : null;
  const enrollment = student.enrollments[0];
  const money = (v: { toString(): string }) => formatMoney(v.toString(), org.currency);
  const netOf = (f: (typeof fees)[number]) => Number(f.amountDue) - Number(f.discount) - Number(f.scholarship);
  const outstandingFees = fees.reduce((n, f) => n + Math.max(0, netOf(f) - Number(f.amountPaid)), 0);
  const feesPaid = fees.filter((f) => f.status === "PAID").length;
  const resultsCount = resultRows.length;

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="Student record"
        title={
          <>
            {student.firstName} {student.lastName}
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
          </>
        }
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs">{student.admissionNumber}</span>
            {enrollment && (
              <span className="rounded-full bg-brand/25 px-2 py-0.5 text-[11px] font-semibold text-brand">
                {enrollment.class.name} · {enrollment.academicYear.name}
              </span>
            )}
            <Badge variant={student.status === "ACTIVE" ? "default" : "secondary"} className="bg-white/10 text-white">
              {student.status.toLowerCase()}
            </Badge>
          </span>
        }
        actions={
          <Button size="sm" variant="secondary" className="gap-1.5" render={<Link href="/school/students" />}>
            <ArrowLeft className="size-4" /> All students
          </Button>
        }
        stats={
          <>
            <HeroStat
              label="Attendance"
              value={attRate === null ? "—" : `${attRate}%`}
              hint={attTotal ? `${attPresent}/${attTotal} days marked` : "no records yet"}
            />
            <HeroStat
              label="Fee balance"
              value={can("fees:read") ? formatMoney(outstandingFees, org.currency) : "—"}
              hint={can("fees:read") ? `${fees.length} account${fees.length === 1 ? "" : "s"} · ${feesPaid} paid` : "fees not visible"}
            />
            <HeroStat
              label="Recent results"
              value={can("exams:read") ? resultsCount.toLocaleString() : "—"}
              hint={can("exams:read") ? "latest marks on file" : "exams not visible"}
            />
            <HeroStat
              label="Enrolled"
              value={formatDate(student.enrolledAt, org.timezone, org.dateFormat)}
              hint={enrollment ? enrollment.academicYear.name : "not enrolled"}
            />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          <QuickAction href={`/school/students/${student.id}`}>Profile</QuickAction>
          {can("attendance:read") && <QuickAction href="/school/attendance">Attendance</QuickAction>}
          {can("exams:read") && <QuickAction href="/school/examinations">Examinations</QuickAction>}
          {can("fees:read") && <QuickAction href="/school/fees">Fees</QuickAction>}
          <QuickAction href="/school/students">All students</QuickAction>
        </div>
      </DeckHero>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <DeckCard index="01 / Record" title="Student record" subtitle="Contact details and enrolment">
            {canWrite ? (
              <div className="space-y-4">
                <ImageUploader kind="student" entityId={student.id} current={student.photoUrl} label="Student photo" />
                <StudentEditForm
                  id={student.id} canMedical={canMedical}
                  initial={{ phone: student.phone ?? "", email: student.email ?? "", address: student.address ?? "", medicalInfo: canMedical ? student.medicalInfo ?? "" : "", emergencyContact: canMedical ? student.emergencyContact ?? "" : "" }}
                />
              </div>
            ) : (
              <div className="text-sm">
                <p>{[student.phone, student.email, student.address].filter(Boolean).join(" · ") || "—"}</p>
                {canMedical && student.medicalInfo && <p className="mt-2"><span className="text-muted-foreground">Medical: </span>{student.medicalInfo}</p>}
              </div>
            )}
            <div className="mt-4 grid grid-cols-3 gap-3">
              <MiniStat label="Status" value={student.status.toLowerCase()} />
              <MiniStat label="Class" value={enrollment?.class.name ?? "—"} />
              <MiniStat label="Gender" value={student.gender?.toLowerCase() ?? "—"} />
            </div>
          </DeckCard>

          <DeckCard index="02 / Guardians" title="Guardians" subtitle="People linked to this student">
            {student.guardians.length === 0 ? (
              <p className="text-sm text-muted-foreground">No guardians on file.</p>
            ) : (
              <ul className="divide-y text-sm">
                {student.guardians.map(({ guardian: g, relationship, isPrimary }) => (
                  <li key={g.id} className="py-2.5 first:pt-0 last:pb-0">
                    {g.firstName} {g.lastName} {relationship && <span className="text-muted-foreground">({relationship})</span>} {isPrimary && <Badge variant="secondary">primary</Badge>}
                    <span className="block text-xs text-muted-foreground">{[g.phone, g.email].filter(Boolean).join(" · ")}</span>
                  </li>
                ))}
              </ul>
            )}
          </DeckCard>
        </div>

        <div className="space-y-4">
          {can("fees:read") && fees.length > 0 && (
            <DeckCard index="03 / Fees" title="Fee accounts" subtitle="Balances across fee structures">
              <ul className="divide-y text-sm">
                {fees.map((f) => {
                  const net = f.amountDue.minus(f.discount).minus(f.scholarship);
                  return (
                    <li key={f.id} className="flex items-center justify-between gap-3 py-2">
                      <span className="truncate">{f.feeStructure.name}</span>
                      <span className="flex shrink-0 items-center gap-2 tabular-nums">
                        {money(f.amountPaid)} / {money(net)}
                        <Badge variant={f.status === "PAID" ? "default" : f.status === "PARTIAL" ? "secondary" : "outline"}>{f.status.toLowerCase()}</Badge>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </DeckCard>
          )}

          {can("exams:read") && resultRows.length > 0 && (
            <DeckCard index="04 / Results" title="Recent results" subtitle="Latest recorded marks">
              <ul className="divide-y text-sm">
                {resultRows.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span className="block truncate">{r.examinationSubject.subject.name}</span>
                      <span className="text-xs text-muted-foreground">· {r.examinationSubject.examination.name}</span>
                    </span>
                    <span className="shrink-0 tabular-nums">{r.score.toString()} / {r.examinationSubject.maxScore.toString()}</span>
                  </li>
                ))}
              </ul>
            </DeckCard>
          )}

          <DeckCard index="05 / Timeline" title="Milestones" subtitle="Key dates on record">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-muted-foreground">Enrolled</dt><dd>{formatDate(student.enrolledAt, org.timezone, org.dateFormat)}</dd></div>
              <div><dt className="text-muted-foreground">Date of birth</dt><dd>{student.dateOfBirth ? formatDate(student.dateOfBirth, org.timezone, org.dateFormat) : "—"}</dd></div>
            </dl>
          </DeckCard>
        </div>
      </div>
    </div>
  );
}
