"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { updateStudent } from "@/app/(dashboard)/school/students/actions";

type Initial = { phone: string; email: string; address: string; medicalInfo: string; emergencyContact: string };

export function StudentEditForm({ id, initial, canMedical }: { id: string; initial: Initial; canMedical: boolean }) {
  const [f, setF] = useState(initial);
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      const r = await updateStudent(id, f);
      if (r.ok) toast.success("Student updated");
      else toast.error(r.error);
    });
  return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <p className="text-sm font-medium">Contact details</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5"><Label>Phone</Label><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
        <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
      </div>
      <div className="space-y-1.5"><Label>Address</Label><Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></div>
      {canMedical && (
        <>
          <div className="space-y-1.5"><Label>Medical information (restricted)</Label><Textarea value={f.medicalInfo} onChange={(e) => setF({ ...f, medicalInfo: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Emergency contact (restricted)</Label><Input value={f.emergencyContact} onChange={(e) => setF({ ...f, emergencyContact: e.target.value })} /></div>
        </>
      )}
      <Button onClick={save} disabled={pending}>{pending ? "Saving…" : "Save changes"}</Button>
    </div>
  );
}
