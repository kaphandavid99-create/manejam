"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveResults } from "@/app/(dashboard)/school/examinations/actions";
import { submitOrQueue } from "@/lib/offline/submit";

type Props = {
  examinationId: string;
  canWrite: boolean;
  subjects: { id: string; name: string; maxScore: number }[];
  students: { id: string; name: string; scores: Record<string, number | null>; versions: Record<string, string | null> }[];
};

export function MarksGrid({ examinationId, canWrite, subjects, students }: Props) {
  const [vals, setVals] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const s of students) for (const sub of subjects) init[`${s.id}|${sub.id}`] = s.scores[sub.id]?.toString() ?? "";
    return init;
  });
  const [pending, start] = useTransition();

  const save = () => {
    const entries: { studentId: string; examinationSubjectId: string; score: number | null; baseUpdatedAt: string | null }[] = [];
    for (const s of students) {
      for (const sub of subjects) {
        const raw = vals[`${s.id}|${sub.id}`].trim();
        const score = raw === "" ? null : Number(raw);
        if (score !== null && (Number.isNaN(score) || score < 0 || score > sub.maxScore)) {
          toast.error(`${s.name}: ${sub.name} must be between 0 and ${sub.maxScore}`);
          return;
        }
        entries.push({ studentId: s.id, examinationSubjectId: sub.id, score, baseUpdatedAt: s.versions[sub.id] ?? null });
      }
    }
    const payload = { examinationId, entries };
    start(async () => {
      const r = await submitOrQueue({ action: () => saveResults(payload), type: "results.save", payload });
      if (r.kind === "queued") toast.success("Saved offline — will sync when you're back online");
      else if (r.kind === "failed") toast.error(r.error);
      else toast.success("Results saved");
    });
  };

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="p-2 font-medium">Student</th>
              {subjects.map((s) => <th key={s.id} className="p-2 font-medium">{s.name} <span className="text-xs font-normal text-muted-foreground">/{s.maxScore}</span></th>)}
            </tr>
          </thead>
          <tbody>
            {students.map((s) => (
              <tr key={s.id} className="border-b last:border-0">
                <td className="whitespace-nowrap p-2">{s.name}</td>
                {subjects.map((sub) => (
                  <td key={sub.id} className="p-1.5">
                    <Input
                      type="number" min={0} max={sub.maxScore} step="0.01" disabled={!canWrite} className="w-20"
                      aria-label={`${s.name} ${sub.name}`}
                      value={vals[`${s.id}|${sub.id}`]}
                      onChange={(e) => setVals({ ...vals, [`${s.id}|${sub.id}`]: e.target.value })}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {canWrite && <Button onClick={save} disabled={pending}>{pending ? "Saving…" : "Save results"}</Button>}
    </div>
  );
}
