"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createExamination, deleteExamination } from "@/app/(dashboard)/school/examinations/actions";

const select = "h-8 w-full rounded-lg border bg-transparent px-2 text-sm";

export function ExamForm({ years, terms, classes, subjects }: {
  years: { id: string; name: string }[]; terms: { id: string; name: string; academicYearId: string }[];
  classes: { id: string; name: string }[]; subjects: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [f, setF] = useState({ name: "", academicYearId: years[0]?.id ?? "", termId: "", classId: classes[0]?.id ?? "", maxScore: "100", subjectIds: [] as string[] });
  const [pending, start] = useTransition();

  if (years.length === 0 || classes.length === 0 || subjects.length === 0) {
    return <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Create an academic year, a class and at least one subject in Academics before setting up an examination.</p>;
  }
  const toggle = (id: string) => setF({ ...f, subjectIds: f.subjectIds.includes(id) ? f.subjectIds.filter((x) => x !== id) : [...f.subjectIds, id] });
  const submit = () =>
    start(async () => {
      const r = await createExamination(f);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success("Examination created");
      router.push(`/school/examinations/${r.id}`);
    });

  return (
    <div className="space-y-2 rounded-xl border bg-card p-4">
      <p className="text-sm font-medium">New examination</p>
      <Input placeholder="Term 1 exam" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <select className={select} value={f.academicYearId} onChange={(e) => setF({ ...f, academicYearId: e.target.value, termId: "" })}>{years.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}</select>
      <select className={select} value={f.termId} onChange={(e) => setF({ ...f, termId: e.target.value })}><option value="">No term</option>{terms.filter((t) => t.academicYearId === f.academicYearId).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
      <select className={select} value={f.classId} onChange={(e) => setF({ ...f, classId: e.target.value })}>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <Input type="number" min="1" value={f.maxScore} onChange={(e) => setF({ ...f, maxScore: e.target.value })} aria-label="Max score per subject" />
      <div className="flex flex-wrap gap-1.5">
        {subjects.map((s) => (
          <button key={s.id} type="button" onClick={() => toggle(s.id)} className={`rounded-full border px-2.5 py-1 text-xs ${f.subjectIds.includes(s.id) ? "border-brand bg-brand/10" : "hover:bg-muted"}`}>{s.name}</button>
        ))}
      </div>
      <Button onClick={submit} disabled={pending || !f.name || f.subjectIds.length === 0}>{pending ? "Creating…" : "Create"}</Button>
    </div>
  );
}

export function DeleteExamButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm" variant="ghost" disabled={pending}
      onClick={() => {
        if (!confirm("Delete this examination and all its results?")) return;
        start(async () => {
          const r = await deleteExamination(id);
          if (r.ok) {
            toast.success("Examination deleted");
            router.push("/school/examinations");
          } else toast.error(r.error);
        });
      }}
    >Delete</Button>
  );
}
