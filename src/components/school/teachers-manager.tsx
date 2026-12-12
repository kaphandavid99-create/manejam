"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createTeacher, deleteTeacher, setTeacherActive } from "@/app/(dashboard)/school/teachers/actions";

type Teacher = { id: string; name: string; email: string | null; phone: string | null; qualification: string | null; isActive: boolean; subjects: string[] };
const blank = { firstName: "", lastName: "", email: "", phone: "", gender: "", qualification: "", hireDate: "" };

export function TeachersManager({ teachers, canWrite }: { teachers: Teacher[]; canWrite: boolean }) {
  const [f, setF] = useState(blank);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, ok: string, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(ok);
        after?.();
      } else toast.error(r.error ?? "Failed");
    });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <section>
        {teachers.length === 0 ? (
          <p className="rounded-xl border border-dashed bg-card p-10 text-center text-sm text-muted-foreground">No teachers yet.</p>
        ) : (
          <div className="divide-y rounded-xl border bg-card text-sm">
            {teachers.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <div>
                  <p className={t.isActive ? "font-medium" : "font-medium text-muted-foreground line-through"}>{t.name}</p>
                  <p className="text-xs text-muted-foreground">{[t.qualification, t.phone, t.email].filter(Boolean).join(" · ") || "—"}</p>
                  {t.subjects.length > 0 && <p className="text-xs text-muted-foreground">Teaches: {t.subjects.join(", ")}</p>}
                </div>
                {canWrite && (
                  <div className="flex gap-1">
                    <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => setTeacherActive(t.id, !t.isActive), t.isActive ? "Deactivated" : "Activated")}>{t.isActive ? "Deactivate" : "Activate"}</Button>
                    <Button size="sm" variant="ghost" disabled={pending} onClick={() => { if (confirm(`Delete ${t.name}?`)) run(() => deleteTeacher(t.id), "Teacher deleted"); }}>Delete</Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
      {canWrite && (
        <aside className="h-fit space-y-2 rounded-xl border bg-card p-4">
          <p className="text-sm font-medium">Add teacher</p>
          <Input placeholder="First name" value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} />
          <Input placeholder="Last name" value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} />
          <Input type="email" placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          <Input placeholder="Phone" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          <Input placeholder="Qualification" value={f.qualification} onChange={(e) => setF({ ...f, qualification: e.target.value })} />
          <Input type="date" aria-label="Hire date" value={f.hireDate} onChange={(e) => setF({ ...f, hireDate: e.target.value })} />
          <Button disabled={pending || !f.firstName || !f.lastName} onClick={() => run(() => createTeacher(f), "Teacher added", () => setF(blank))}>Add teacher</Button>
        </aside>
      )}
    </div>
  );
}
