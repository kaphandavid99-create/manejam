"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { setStudentStatus } from "@/app/(dashboard)/school/students/actions";

export function StudentStatusSelect({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  return (
    <select
      defaultValue={status}
      disabled={pending}
      aria-label="Student status"
      className="h-8 rounded-lg border bg-transparent px-2 text-xs"
      onChange={(e) => {
        const next = e.target.value;
        if (next === "ARCHIVED" && !confirm("Archive this student? They will be hidden from lists.")) return;
        start(async () => {
          const r = await setStudentStatus(id, next);
          if (r.ok) toast.success("Status updated");
          else toast.error(r.error);
        });
      }}
    >
      {["ACTIVE", "TRANSFERRED", "GRADUATED", "SUSPENDED", "ARCHIVED"].map((s) => <option key={s} value={s}>{s.toLowerCase()}</option>)}
    </select>
  );
}
