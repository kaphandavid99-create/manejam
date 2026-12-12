"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRun } from "@/components/use-run";
import { createCustomer, deleteCustomer } from "@/app/(dashboard)/business/customers/actions";

type Row = { id: string; name: string; contact: string; creditLimit: string; owed: string };

export function CustomersManager({ customers, canWrite }: { customers: Row[]; canWrite: boolean }) {
  const { pending, run } = useRun();
  const [f, setF] = useState({ name: "", email: "", phone: "", address: "", creditLimit: "0" });
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <section>
        {customers.length === 0 ? (
          <p className="rounded-xl border border-dashed bg-card p-10 text-center text-sm text-muted-foreground">No customers yet.</p>
        ) : (
          <div className="divide-y rounded-xl border bg-card text-sm">
            {customers.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <div><p className="font-medium">{c.name}</p><p className="text-xs text-muted-foreground">{c.contact || "—"} · credit limit {c.creditLimit}</p></div>
                <div className="flex items-center gap-3">
                  <span className={c.owed !== "0" ? "text-destructive" : "text-muted-foreground"}>Owes {c.owed}</span>
                  {canWrite && <Button size="sm" variant="ghost" disabled={pending} onClick={() => { if (confirm(`Delete ${c.name}?`)) run(() => deleteCustomer(c.id), "Customer deleted"); }}>Delete</Button>}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      {canWrite && (
        <aside className="h-fit space-y-2 rounded-xl border bg-card p-4">
          <p className="text-sm font-medium">Add customer</p>
          <Input placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <Input type="email" placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          <Input placeholder="Phone" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          <Input placeholder="Address" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />
          <Input type="number" min="0" placeholder="Credit limit" value={f.creditLimit} onChange={(e) => setF({ ...f, creditLimit: e.target.value })} />
          <Button disabled={pending || !f.name} onClick={() => run(() => createCustomer(f), "Customer added", () => setF({ name: "", email: "", phone: "", address: "", creditLimit: "0" }))}>Add customer</Button>
        </aside>
      )}
    </div>
  );
}
