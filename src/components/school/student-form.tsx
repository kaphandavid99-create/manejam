"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createStudent } from "@/app/(dashboard)/school/students/actions";

const empty = {
  firstName: "", lastName: "", admissionNumber: "", dateOfBirth: "", gender: "", phone: "", email: "", address: "", classId: "",
  guardianFirstName: "", guardianLastName: "", guardianPhone: "", guardianEmail: "", guardianRelationship: "",
};

export function StudentForm({ classes }: { classes: { id: string; name: string }[] }) {
  const router = useRouter();
  const [f, setF] = useState(empty);
  const [pending, start] = useTransition();
  const bind = (k: keyof typeof empty) => ({ value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value }) });

  const submit = () =>
    start(async () => {
      const r = await createStudent(f);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success("Student added");
      router.push("/school/students");
    });

  const select = "h-8 w-full rounded-lg border bg-transparent px-2 text-sm";
  return (
    <div className="max-w-2xl space-y-6 rounded-xl border bg-card p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5"><Label>First name *</Label><Input {...bind("firstName")} /></div>
        <div className="space-y-1.5"><Label>Last name *</Label><Input {...bind("lastName")} /></div>
        <div className="space-y-1.5"><Label>Admission number</Label><Input placeholder="Auto-generated if empty" {...bind("admissionNumber")} /></div>
        <div className="space-y-1.5"><Label>Date of birth</Label><Input type="date" {...bind("dateOfBirth")} /></div>
        <div className="space-y-1.5"><Label>Gender</Label>
          <select className={select} {...bind("gender")}><option value="">—</option><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option></select>
        </div>
        <div className="space-y-1.5"><Label>Class</Label>
          <select className={select} {...bind("classId")}><option value="">Not enrolled</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </div>
        <div className="space-y-1.5"><Label>Phone</Label><Input {...bind("phone")} /></div>
        <div className="space-y-1.5"><Label>Email</Label><Input type="email" {...bind("email")} /></div>
      </div>
      <div className="space-y-1.5"><Label>Address</Label><Input {...bind("address")} /></div>
      <fieldset className="space-y-3 border-t pt-4">
        <legend className="text-sm font-medium">Primary guardian (optional)</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input placeholder="First name" {...bind("guardianFirstName")} />
          <Input placeholder="Last name" {...bind("guardianLastName")} />
          <Input placeholder="Phone" {...bind("guardianPhone")} />
          <Input type="email" placeholder="Email" {...bind("guardianEmail")} />
          <Input placeholder="Relationship (e.g. Mother)" {...bind("guardianRelationship")} />
        </div>
      </fieldset>
      <div className="flex gap-2">
        <Button onClick={submit} disabled={pending || !f.firstName || !f.lastName}>{pending ? "Saving…" : "Add student"}</Button>
        <Button variant="ghost" onClick={() => router.back()}>Cancel</Button>
      </div>
    </div>
  );
}
