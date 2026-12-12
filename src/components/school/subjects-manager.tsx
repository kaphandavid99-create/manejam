"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { assignSubjectToClass, createSubject, removeClassSubject } from "@/app/(dashboard)/school/academics/subject-actions";

type Props = {
  subjects: { id: string; name: string; code: string | null }[];
  classes: { id: string; name: string }[];
  teachers: { id: string; name: string }[];
  assignments: { id: string; className: string; subjectName: string; teacherName: string | null; coefficient: string }[];
  canWrite: boolean;
};
const select = "h-8 w-full rounded-lg border bg-transparent px-2 text-sm";

export function SubjectsManager({ subjects, classes, teachers, assignments, canWrite }: Props) {
  const [pending, start] = useTransition();
  const [s, setS] = useState({ name: "", code: "" });
  const [a, setA] = useState({ classId: classes[0]?.id ?? "", subjectId: "", teacherId: "", coefficient: "1" });
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, ok: string, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(ok);
        after?.();
      } else toast.error(r.error ?? "Failed");
    });

  return (
    <section className="space-y-4">
      <h2 className="font-medium">Subjects</h2>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          {subjects.length === 0 ? (
            <p className="rounded-xl border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">No subjects yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2">{subjects.map((x) => <span key={x.id} className="rounded-full border bg-card px-3 py-1 text-sm">{x.name}{x.code ? ` (${x.code})` : ""}</span>)}</div>
          )}
          {canWrite && (
            <div className="flex gap-2">
              <Input placeholder="Mathematics" value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} />
              <Input placeholder="Code" className="w-24" value={s.code} onChange={(e) => setS({ ...s, code: e.target.value })} />
              <Button disabled={pending || !s.name} onClick={() => run(() => createSubject(s), "Subject added", () => setS({ name: "", code: "" }))}>Add</Button>
            </div>
          )}
        </div>
        <div className="space-y-3">
          {assignments.length > 0 && (
            <div className="divide-y rounded-xl border bg-card text-sm">
              {assignments.map((x) => (
                <div key={x.id} className="flex items-center justify-between p-2.5">
                  <span>{x.className} · {x.subjectName} <span className="text-xs text-muted-foreground">(coef {x.coefficient}{x.teacherName ? `, ${x.teacherName}` : ""})</span></span>
                  {canWrite && <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => removeClassSubject(x.id), "Removed")}>Remove</Button>}
                </div>
              ))}
            </div>
          )}
          {canWrite && classes.length > 0 && subjects.length > 0 && (
            <div className="space-y-2 rounded-xl border bg-card p-4">
              <p className="text-sm font-medium">Assign subject to class</p>
              <select className={select} value={a.classId} onChange={(e) => setA({ ...a, classId: e.target.value })}>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
              <select className={select} value={a.subjectId} onChange={(e) => setA({ ...a, subjectId: e.target.value })}><option value="">Subject…</option>{subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
              <select className={select} value={a.teacherId} onChange={(e) => setA({ ...a, teacherId: e.target.value })}><option value="">No teacher</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
              <Input type="number" step="0.5" min="0.5" value={a.coefficient} onChange={(e) => setA({ ...a, coefficient: e.target.value })} aria-label="Coefficient" />
              <Button disabled={pending || !a.subjectId} onClick={() => run(() => assignSubjectToClass(a), "Subject assigned")}>Assign</Button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
