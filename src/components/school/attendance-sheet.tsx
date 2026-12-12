"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { saveAttendance } from "@/app/(dashboard)/school/attendance/actions";
import { submitOrQueue } from "@/lib/offline/submit";

const STATUSES = ["PRESENT", "ABSENT", "LATE", "EXCUSED"] as const;
type Status = (typeof STATUSES)[number];

export function AttendanceSheet({ classId, date, students, canWrite }: {
  classId: string; date: string; canWrite: boolean;
  students: { id: string; name: string; admissionNumber: string; status: Status | null; baseUpdatedAt: string | null }[];
}) {
  const [marks, setMarks] = useState<Record<string, Status>>(() => Object.fromEntries(students.map((s) => [s.id, s.status ?? "PRESENT"])));
  const [pending, start] = useTransition();

  const setAll = (s: Status) => setMarks(Object.fromEntries(students.map((x) => [x.id, s])));
  const save = () =>
    start(async () => {
      const payload = {
        classId, date,
        records: students.map((s) => ({ studentId: s.id, status: marks[s.id], baseUpdatedAt: s.baseUpdatedAt })),
      };
      const r = await submitOrQueue({ action: () => saveAttendance(payload), type: "attendance.save", payload });
      if (r.kind === "queued") toast.success("Saved offline — will sync when you're back online");
      else if (r.kind === "failed") toast.error(r.error);
      else toast.success(`Attendance saved for ${students.length} students`);
    });

  return (
    <div className="space-y-4">
      {canWrite && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Mark all:</span>
          {STATUSES.map((s) => <Button key={s} size="sm" variant="outline" onClick={() => setAll(s)}>{s.toLowerCase()}</Button>)}
        </div>
      )}
      <div className="divide-y rounded-xl border bg-card">
        {students.map((s) => (
          <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
            <div><p className="font-medium">{s.name}</p><p className="font-mono text-xs text-muted-foreground">{s.admissionNumber}</p></div>
            <div className="flex gap-1">
              {STATUSES.map((st) => (
                <button
                  key={st} type="button" disabled={!canWrite}
                  onClick={() => setMarks({ ...marks, [s.id]: st })}
                  className={cn("rounded-md border px-2 py-1 text-xs capitalize", marks[s.id] === st ? (st === "ABSENT" ? "border-destructive bg-destructive/10 text-destructive" : "border-brand bg-brand/10") : "hover:bg-muted")}
                >{st.toLowerCase()}</button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {canWrite && <Button onClick={save} disabled={pending}>{pending ? "Saving…" : "Save attendance"}</Button>}
    </div>
  );
}
