"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createFeeStructure, recordPayment } from "@/app/(dashboard)/school/fees/actions";

const METHODS = ["CASH", "MTN_MOMO", "ORANGE_MONEY", "BANK_TRANSFER", "CARD", "OTHER"];
const select = "h-8 w-full rounded-lg border bg-transparent px-2 text-sm";

export function FeeStructureForm({ years, terms, classes }: {
  years: { id: string; name: string }[]; terms: { id: string; name: string; academicYearId: string }[]; classes: { id: string; name: string }[];
}) {
  const [f, setF] = useState({ name: "", amount: "", academicYearId: years[0]?.id ?? "", termId: "", classId: "", dueDate: "" });
  const [pending, start] = useTransition();
  const submit = () =>
    start(async () => {
      const r = await createFeeStructure(f);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success(`Fee created and assigned to ${r.assigned} student${r.assigned === 1 ? "" : "s"}`);
      setF({ ...f, name: "", amount: "" });
    });
  if (years.length === 0) return <p className="text-sm text-muted-foreground">Create an academic year before defining fees.</p>;
  return (
    <div className="space-y-2 rounded-xl border bg-card p-4">
      <p className="text-sm font-medium">New fee structure</p>
      <Input placeholder="Tuition" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <Input type="number" min="0" step="0.01" placeholder="Amount" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
      <select className={select} value={f.academicYearId} onChange={(e) => setF({ ...f, academicYearId: e.target.value, termId: "" })}>
        {years.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
      </select>
      <select className={select} value={f.termId} onChange={(e) => setF({ ...f, termId: e.target.value })}>
        <option value="">Whole year</option>{terms.filter((t) => t.academicYearId === f.academicYearId).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
      <select className={select} value={f.classId} onChange={(e) => setF({ ...f, classId: e.target.value })}>
        <option value="">All classes</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <Input type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} aria-label="Due date" />
      <Button onClick={submit} disabled={pending || !f.name || !f.amount}>{pending ? "Creating…" : "Create & assign"}</Button>
    </div>
  );
}

export function PaymentButton({ studentFeeId, outstanding, label }: { studentFeeId: string; outstanding: string; label: string }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(outstanding);
  const [method, setMethod] = useState("CASH");
  const [reference, setReference] = useState("");
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      const r = await recordPayment({ studentFeeId, amount, method, reference });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success(`Payment recorded — receipt ${r.receipt}`);
      setOpen(false);
    });

  if (!open) return <Button size="sm" variant="outline" onClick={() => setOpen(true)}>Record payment</Button>;
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label={`Payment for ${label}`}>
      <Input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-28" />
      <select className="h-8 rounded-lg border bg-transparent px-2 text-xs" value={method} onChange={(e) => setMethod(e.target.value)}>
        {METHODS.map((m) => <option key={m} value={m}>{m.replace("_", " ").toLowerCase()}</option>)}
      </select>
      <Input placeholder="Reference" value={reference} onChange={(e) => setReference(e.target.value)} className="w-28" />
      <Button size="sm" onClick={submit} disabled={pending}>{pending ? "…" : "Save"}</Button>
      <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
    </div>
  );
}
