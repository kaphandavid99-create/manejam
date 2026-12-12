import Link from "next/link";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { roleHasPermission } from "@/lib/permissions";
import { todayInZone } from "@/lib/actions";
import { formatDate, formatMoney } from "@/lib/utilities/format";
import { Button } from "@/components/ui/button";
import { BusinessScene } from "@/components/three-scenes";
import { DeckCard, DeckHero, HeroStat, MiniStat, QuickAction } from "@/components/dashboard/deck";
import { DailyBars, RankedBars } from "@/components/dashboard/business-charts";
import { ExpensesManager } from "@/components/business/expenses-manager";

export const metadata = { title: "Expenses" };

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { organization: org, organizationId, role } = await requireTenant("expenses:read");
  const today = todayInZone(org.timezone).toISOString().slice(0, 10);
  const raw = (await searchParams).month;
  const month = raw && /^\d{4}-(0[1-9]|1[0-2])$/.test(raw) ? raw : today.slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, 1));
  const end = new Date(Date.UTC(y, m, 1));
  const where = { organizationId, deletedAt: null, incurredAt: { gte: start, lt: end } };
  const [expenses, sum, count, cats] = await Promise.all([
    db.expense.findMany({ where, orderBy: { incurredAt: "desc" }, take: 300, include: { category: { select: { name: true } } } }),
    db.expense.aggregate({ where, _sum: { amount: true } }),
    db.expense.count({ where }),
    db.expenseCategory.findMany({ where: { organizationId }, orderBy: { name: "asc" }, select: { name: true } }),
  ]);
  const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
  const f = (v: { toString(): string }) => formatMoney(v.toString(), org.currency);
  const total = sum._sum.amount ?? 0;

  // Daily spend + category breakdown for the selected month
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const dailyMap = new Map<number, number>();
  const catMap = new Map<string, number>();
  let largest = { description: "", amount: 0 };
  for (const e of expenses) {
    const amt = Number(e.amount.toString());
    const day = e.incurredAt.getUTCDate();
    dailyMap.set(day, (dailyMap.get(day) ?? 0) + amt);
    const cat = e.category?.name ?? "Uncategorized";
    catMap.set(cat, (catMap.get(cat) ?? 0) + amt);
    if (amt > largest.amount) largest = { description: e.description, amount: amt };
  }
  const daily = Array.from({ length: daysInMonth }, (_, i) => ({
    label: String(i + 1),
    value: dailyMap.get(i + 1) ?? 0,
  }));
  const topCats = [...catMap.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="Business command deck"
        title={
          <>
            Expenses
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
          </>
        }
        subtitle={`Spend for ${month} · dates use UTC month boundaries`}
        actions={
          <>
            <Button size="sm" variant="outline" className="gap-1.5" render={<Link href={`/business/expenses?month=${prev}`} />}>
              ← {prev}
            </Button>
            <Button size="sm" variant="outline" className="gap-1.5" render={<Link href={`/business/expenses?month=${next}`} />}>
              {next} →
            </Button>
          </>
        }
        stats={
          <>
            <HeroStat label={`Spend · ${month}`} value={f(total)} hint={`${count.toLocaleString()} expense${count === 1 ? "" : "s"}`} />
            <HeroStat label="Daily average" value={f(daysInMonth ? Number(total.toString()) / daysInMonth : 0)} hint="Across the month" />
            <HeroStat label="Top category" value={topCats[0]?.label ?? "—"} hint={topCats[0] ? f(topCats[0].value) : undefined} />
            <HeroStat
              label="Largest expense"
              value={largest.amount > 0 ? f(largest.amount) : "—"}
              hint={largest.description ? largest.description.slice(0, 28) : undefined}
            />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          <QuickAction href="/business/finance">Finance</QuickAction>
          <QuickAction href="/business/purchases">Purchases</QuickAction>
          <QuickAction href="/business/employees">Employees</QuickAction>
        </div>
      </DeckHero>

      <BusinessScene className="h-28 w-full overflow-hidden rounded-2xl border bg-gradient-to-r from-accent/60 via-transparent to-transparent sm:h-32" />

      {/* ── Bento analytics ───────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-3">
        <DeckCard index="01 / Momentum" title="Daily spend" subtitle={month} className="lg:col-span-2">
          <DailyBars data={daily} />
          <div className="mt-3 grid grid-cols-3 gap-2">
            <MiniStat label="Total" value={f(total)} />
            <MiniStat label="Entries" value={count.toLocaleString()} />
            <MiniStat label="Categories" value={catMap.size.toLocaleString()} />
          </div>
        </DeckCard>

        <DeckCard index="02 / Breakdown" title="By category" subtitle="Top spending categories">
          {topCats.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No expenses this month.</p>
          ) : (
            <RankedBars data={topCats} />
          )}
        </DeckCard>
      </div>

      {/* ── Ledger ────────────────────────────────────────── */}
      <DeckCard
        index="03 / Ledger"
        title="Expense ledger"
        subtitle={`${count.toLocaleString()} record${count === 1 ? "" : "s"} · ${month}`}
        bodyClassName="p-0"
      >
        <ExpensesManager
          canWrite={roleHasPermission(role, "expenses:write")}
          today={today}
          categories={cats.map((c) => c.name)}
          expenses={expenses.map((e) => ({ id: e.id, description: e.description, category: e.category?.name ?? "", date: formatDate(e.incurredAt, "UTC", org.dateFormat), amount: f(e.amount) }))}
        />
      </DeckCard>
    </div>
  );
}
