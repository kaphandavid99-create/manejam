"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRun } from "@/components/use-run";
import { createExpense, deleteExpense } from "@/app/(dashboard)/business/expenses/actions";

type Row = { id: string; description: string; category: string; date: string; amount: string };

export function ExpensesManager({ expenses, categories, today, canWrite }: { expenses: Row[]; categories: string[]; today: string; canWrite: boolean }) {
  const { pending, run } = useRun();
  const blank = { description: "", amount: "", incurredAt: today, categoryName: "", recurrence: "NONE" };
  const [f, setF] = useState(blank);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <section>
        {expenses.length === 0 ? (
          <p className="rounded-xl border border-dashed bg-card p-10 text-center text-sm text-muted-foreground">No expenses this month.</p>
        ) : (
          <div className="divide-y rounded-xl border bg-card text-sm">
            {expenses.map((e) => (
              <div key={e.id} className="flex items-center justify-between gap-2 p-3">
                <div><p className="font-medium">{e.description}</p><p className="text-xs text-muted-foreground">{e.date} · {e.category || "Uncategorized"}</p></div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold">{e.amount}</span>
                  {canWrite && <Button size="sm" variant="ghost" disabled={pending} onClick={() => { if (confirm("Delete this expense?")) run(() => deleteExpense(e.id), "Expense deleted"); }}>Delete</Button>}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      {canWrite && (
        <aside className="h-fit space-y-2 rounded-xl border bg-card p-4">
          <p className="text-sm font-medium">Record expense</p>
          <Input placeholder="Description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          <Input type="number" min="0" placeholder="Amount" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          <Input type="date" value={f.incurredAt} onChange={(e) => setF({ ...f, incurredAt: e.target.value })} />
          <Input list="expense-cats" placeholder="Category" value={f.categoryName} onChange={(e) => setF({ ...f, categoryName: e.target.value })} />
          <datalist id="expense-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={f.recurrence} onChange={(e) => setF({ ...f, recurrence: e.target.value })}>
            {["NONE", "WEEKLY", "MONTHLY", "YEARLY"].map((r) => <option key={r} value={r}>{r === "NONE" ? "One-off" : r.toLowerCase()}</option>)}
          </select>
          <Button disabled={pending || !f.description || !f.amount} onClick={() => run(() => createExpense(f), "Expense recorded", () => setF(blank))}>Add expense</Button>
        </aside>
      )}
    </div>
  );
}
