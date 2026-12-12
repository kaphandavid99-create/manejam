import { notFound } from "next/navigation";
import { requireTenant } from "@/lib/auth/session";
import { loadExamination, reportCardSignatories, type Signatory } from "@/lib/services/report-card";
import { formatDate } from "@/lib/utilities/format";
import { PrintButton } from "@/components/school/print-button";

export const metadata = { title: "Report card" };

function InfoItem({ label, value, mono = false }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="bg-white px-5 py-3">
      <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">{label}</dt>
      <dd className={mono ? "mt-0.5 font-mono text-sm font-medium text-slate-800" : "mt-0.5 text-sm font-medium text-slate-800"}>{value}</dd>
    </div>
  );
}

function SignatureBlock({ signatory }: { signatory: Signatory }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">{signatory.title || "Authorized signatory"}</p>
      <div className="mt-12 border-b border-slate-400" aria-hidden />
      <p className="mt-2 min-h-5 text-sm font-medium text-slate-800">{signatory.name || "\u00A0"}</p>
    </div>
  );
}

export default async function ReportCardPage({ params }: { params: Promise<{ id: string; studentId: string }> }) {
  const { organization: org, organizationId } = await requireTenant("exams:read");
  const { id, studentId } = await params;
  const data = await loadExamination(organizationId, id);
  const student = data?.students.find((s) => s.id === studentId);
  if (!data || !student) notFound();
  const { exam, scale } = data;

  const configured = reportCardSignatories(org.settings);
  const signatories: Signatory[] = [
    ...(configured.length
      ? configured
      : [
          { title: "Head of School", name: "" },
          { title: "Class Teacher", name: "" },
        ]),
    { title: "Parent / Guardian", name: "" },
  ];

  const contactLine = [org.address, org.city, org.country].filter(Boolean).join(" · ");
  const reachLine = [org.email, org.phone].filter(Boolean).join(" · ");
  const period = `${exam.academicYear.name}${exam.term ? ` · ${exam.term.name}` : ""}`;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex justify-end print:hidden">
        <PrintButton />
      </div>

      <article
        className="overflow-hidden rounded-2xl border bg-white text-slate-900 shadow-[0_1px_3px_rgb(23_43_77/0.08)] print:rounded-none print:border-0 print:shadow-none"
        style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
      >
        {/* ── Letterhead ─────────────────────────────────── */}
        <header className="relative bg-[#0d1830] bg-[radial-gradient(120%_160%_at_0%_0%,#1b3a6b_0%,#0d1830_55%,#0a1226_100%)] px-6 pb-6 pt-8 text-white sm:px-10">
          <div className="flex items-center gap-5">
            {org.logoUrl ? (
              <img src={org.logoUrl} alt="" className="size-16 shrink-0 rounded-2xl bg-white/10 object-cover ring-1 ring-white/20" />
            ) : (
              <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-white/10 font-display text-2xl font-semibold ring-1 ring-white/20" aria-hidden>
                {org.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-brand">Official report</p>
              <h1 className="mt-1 truncate font-display text-2xl font-semibold tracking-tight sm:text-3xl">{org.name}</h1>
              {(contactLine || reachLine) && (
                <p className="mt-1.5 truncate text-xs text-slate-300">
                  {[contactLine, reachLine].filter(Boolean).join("  ·  ")}
                </p>
              )}
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-brand via-teal-300/70 to-transparent" aria-hidden />
        </header>

        {/* ── Report title ───────────────────────────────── */}
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 bg-slate-50 px-6 py-5 sm:px-10">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-brand">Student report card</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight">{exam.name}</h2>
            <p className="mt-0.5 text-xs text-slate-500">{exam.class.name} · {period}</p>
          </div>
          <p className="text-right text-xs text-slate-500">
            Class size
            <span className="block font-display text-lg font-semibold tabular-nums text-slate-800">{data.students.length}</span>
          </p>
        </div>

        {/* ── Student ────────────────────────────────────── */}
        <section className="border-b border-slate-200">
          <div className="flex items-baseline justify-between px-6 pb-1 pt-5 sm:px-10">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400">Student details</h3>
            <p className="text-xs text-slate-400">{student.firstName} {student.lastName}</p>
          </div>
          <dl className="grid grid-cols-2 gap-px bg-slate-200 sm:grid-cols-4">
            <InfoItem label="Full name" value={`${student.firstName} ${student.lastName}`} />
            <InfoItem label="Admission no." value={student.admissionNumber} mono />
            <InfoItem label="Class" value={exam.class.name} />
            <InfoItem
              label="Period"
              value={period}
            />
            <InfoItem
              label="Date of birth"
              value={student.dateOfBirth ? formatDate(student.dateOfBirth, org.timezone, org.dateFormat) : "—"}
            />
            <InfoItem
              label="Gender"
              value={student.gender ? student.gender.charAt(0) + student.gender.slice(1).toLowerCase() : "—"}
            />
          </dl>
        </section>

        {/* ── Grades ─────────────────────────────────────── */}
        <section className="px-6 py-6 sm:px-10">
          <h3 className="mb-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400">Subject results</h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-slate-200 bg-slate-50 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                <th className="py-2.5 pl-3 pr-4">Subject</th>
                <th className="px-3 py-2.5 text-right">Score</th>
                <th className="px-3 py-2.5 text-center">Coef.</th>
                <th className="py-2.5 pl-3 pr-3">Grade</th>
              </tr>
            </thead>
            <tbody>
              {student.rows.map((r) => (
                <tr key={r.examSubjectId} className="border-b border-slate-100 last:border-0">
                  <td className="py-2.5 pl-3 pr-4 font-medium text-slate-800">{r.name}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">
                    {r.score === null ? "—" : `${r.score} / ${r.maxScore}`}
                  </td>
                  <td className="px-3 py-2.5 text-center tabular-nums text-slate-600">{r.coefficient}</td>
                  <td className="py-2.5 pl-3 pr-3">
                    {r.grade ? (
                      <span className="inline-flex items-center gap-2">
                        <span className="inline-flex size-6 items-center justify-center rounded-md bg-[#0d1830] text-[11px] font-bold text-white">
                          {r.grade.grade}
                        </span>
                        {r.grade.remark && <span className="text-xs text-slate-500">{r.grade.remark}</span>}
                      </span>
                    ) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* ── Summary ──────────────────────────────────── */}
          <div className="mt-6 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200">
            <div className="bg-white px-4 py-4 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Average</p>
              <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-slate-900">
                {student.average === null ? "—" : `${student.average}%`}
              </p>
            </div>
            <div className="bg-white px-4 py-4 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Overall grade</p>
              <p className="mt-1 font-display text-2xl font-semibold text-slate-900">{student.overall?.grade ?? "—"}</p>
            </div>
            <div className="bg-white px-4 py-4 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Class rank</p>
              <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-slate-900">
                {student.rank ?? "—"}
                <span className="text-sm font-normal text-slate-400"> / {data.students.length}</span>
              </p>
            </div>
          </div>

          {/* ── Grade scale legend ────────────────────────── */}
          {scale.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-500">
              <span className="font-semibold uppercase tracking-[0.14em] text-slate-400">Grading scale</span>
              {scale.map((b) => (
                <span key={b.grade} className="inline-flex items-center gap-1">
                  <span className="font-semibold text-slate-700">{b.grade}</span>
                  {b.remark ? <span>· {b.remark}</span> : null}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* ── Signatures ─────────────────────────────────── */}
        <footer className="border-t border-slate-200 bg-slate-50 px-6 py-8 sm:px-10">
          <div className="grid gap-x-8 gap-y-10 sm:grid-cols-3">
            {signatories.map((s, i) => (
              <SignatureBlock key={i} signatory={s} />
            ))}
          </div>
          <div className="mt-10 flex items-end justify-between gap-4">
            <p className="text-[11px] text-slate-400">
              Generated by Manejam · {org.name}
            </p>
            <p className="text-xs text-slate-500">
              Date <span className="inline-block w-36 border-b border-slate-400 align-baseline" aria-hidden />
            </p>
          </div>
        </footer>
      </article>
    </div>
  );
}
