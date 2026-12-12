"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createAcademicYear, createClass, createTerm, deleteClass } from "@/app/(dashboard)/school/academics/actions";

type Year = { id: string; name: string; range: string; isCurrent: boolean; terms: { id: string; name: string; range: string }[] };
type Klass = { id: string; name: string; level: number | null; capacity: number | null; students: number };

function useRun() {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, success: string, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(success);
        after?.();
      } else toast.error(r.error ?? "Failed");
    });
  return { pending, run };
}

export function AcademicsManager({ years, classes, canWrite }: { years: Year[]; classes: Klass[]; canWrite: boolean }) {
  const { pending, run } = useRun();
  const [y, setY] = useState({ name: "", startDate: "", endDate: "", isCurrent: years.length === 0 });
  const [t, setT] = useState({ academicYearId: years[0]?.id ?? "", name: "", startDate: "", endDate: "" });
  const [c, setC] = useState({ name: "", level: "", capacity: "" });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="space-y-4">
        <h2 className="font-medium">Academic years &amp; terms</h2>
        {years.length === 0 ? (
          <p className="rounded-xl border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">No academic year yet. Create one to start enrolling students.</p>
        ) : (
          <div className="space-y-3">
            {years.map((yr) => (
              <div key={yr.id} className="rounded-xl border bg-card p-4 text-sm">
                <p className="font-medium">{yr.name} {yr.isCurrent && <span className="ml-2 rounded bg-brand/15 px-1.5 py-0.5 text-xs">current</span>}</p>
                <p className="text-xs text-muted-foreground">{yr.range}</p>
                <ul className="mt-2 space-y-1">
                  {yr.terms.map((tm) => <li key={tm.id} className="text-muted-foreground">{tm.name} · {tm.range}</li>)}
                </ul>
              </div>
            ))}
          </div>
        )}
        {canWrite && (
          <>
            <div className="space-y-2 rounded-xl border bg-card p-4">
              <p className="text-sm font-medium">New academic year</p>
              <Input placeholder="2025/2026" value={y.name} onChange={(e) => setY({ ...y, name: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <div><Label className="text-xs">Start</Label><Input type="date" value={y.startDate} onChange={(e) => setY({ ...y, startDate: e.target.value })} /></div>
                <div><Label className="text-xs">End</Label><Input type="date" value={y.endDate} onChange={(e) => setY({ ...y, endDate: e.target.value })} /></div>
              </div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={y.isCurrent} onChange={(e) => setY({ ...y, isCurrent: e.target.checked })} /> Set as current year</label>
              <Button disabled={pending} onClick={() => run(() => createAcademicYear(y), "Academic year created", () => setY({ ...y, name: "", startDate: "", endDate: "" }))}>Add year</Button>
            </div>
            {years.length > 0 && (
              <div className="space-y-2 rounded-xl border bg-card p-4">
                <p className="text-sm font-medium">New term</p>
                <select className="h-8 w-full rounded-lg border bg-transparent px-2 text-sm" value={t.academicYearId} onChange={(e) => setT({ ...t, academicYearId: e.target.value })}>
                  {years.map((yr) => <option key={yr.id} value={yr.id}>{yr.name}</option>)}
                </select>
                <Input placeholder="Term 1" value={t.name} onChange={(e) => setT({ ...t, name: e.target.value })} />
                <div className="grid grid-cols-2 gap-2">
                  <Input type="date" value={t.startDate} onChange={(e) => setT({ ...t, startDate: e.target.value })} />
                  <Input type="date" value={t.endDate} onChange={(e) => setT({ ...t, endDate: e.target.value })} />
                </div>
                <Button disabled={pending} onClick={() => run(() => createTerm(t), "Term created", () => setT({ ...t, name: "", startDate: "", endDate: "" }))}>Add term</Button>
              </div>
            )}
          </>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-medium">Classes</h2>
        {classes.length === 0 ? (
          <p className="rounded-xl border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">No classes yet.</p>
        ) : (
          <div className="divide-y rounded-xl border bg-card text-sm">
            {classes.map((k) => (
              <div key={k.id} className="flex items-center justify-between p-3">
                <div>
                  <p className="font-medium">{k.name}</p>
                  <p className="text-xs text-muted-foreground">{k.students} student{k.students === 1 ? "" : "s"}{k.capacity ? ` / ${k.capacity}` : ""}</p>
                </div>
                {canWrite && <Button variant="ghost" size="sm" disabled={pending} onClick={() => { if (confirm(`Delete ${k.name}?`)) run(() => deleteClass(k.id), "Class deleted"); }}>Delete</Button>}
              </div>
            ))}
          </div>
        )}
        {canWrite && (
          <div className="space-y-2 rounded-xl border bg-card p-4">
            <p className="text-sm font-medium">New class</p>
            <Input placeholder="Form 1A" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <Input type="number" placeholder="Level (optional)" value={c.level} onChange={(e) => setC({ ...c, level: e.target.value })} />
              <Input type="number" placeholder="Capacity (optional)" value={c.capacity} onChange={(e) => setC({ ...c, capacity: e.target.value })} />
            </div>
            <Button
              disabled={pending}
              onClick={() => run(() => createClass({ name: c.name, level: c.level || undefined, capacity: c.capacity || undefined }), "Class created", () => setC({ name: "", level: "", capacity: "" }))}
            >Add class</Button>
          </div>
        )}
      </section>
    </div>
  );
}
