import Link from "next/link";
import { Wallet } from "lucide-react";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { roleHasPermission } from "@/lib/permissions";
import { formatMoney } from "@/lib/utilities/format";
import { Prisma } from "@/generated/prisma/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FeeStructureForm, PaymentButton } from "@/components/school/fees-forms";
import { SchoolScene } from "@/components/three-scenes";
import { DeckCard, DeckHero, HeroStat, MiniStat, QuickAction } from "@/components/dashboard/deck";
import { CollectionTrendChart, MethodDonut } from "@/components/dashboard/school-charts";

export const metadata = { title: "School fees" };
const PAGE_SIZE = 25;

const dec = (v: Prisma.Decimal | null | undefined) => (v ?? new Prisma.Decimal(0));
const monthKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  PAID: "default",
  PARTIAL: "secondary",
  UNPAID: "outline",
  WAIVED: "outline",
};

export default async function FeesPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const { organization: org, organizationId, role } = await requireTenant("fees:read");
  const sp = await searchParams;
  const can = (p: Parameters<typeof roleHasPermission>[1]) => roleHasPermission(role, p);
  const canWrite = can("fees:write");
  const page = Math.max(1, Number(sp.page) || 1);
  const status = ["UNPAID", "PARTIAL", "PAID", "WAIVED"].includes(sp.status ?? "") ? (sp.status as "UNPAID" | "PARTIAL" | "PAID" | "WAIVED") : undefined;
  const where = { organizationId, ...(status ? { status } : {}) };
  const money = (v: Prisma.Decimal | string | number) => formatMoney(v.toString(), org.currency);

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const months6 = Array.from({ length: 6 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - (5 - i), 1));

  const [fees, total, structures, years, terms, classes, payments6m, feeAgg, statusCounts, feeTotal] = await Promise.all([
    db.studentFee.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      include: { student: { select: { firstName: true, lastName: true, admissionNumber: true } }, feeStructure: { select: { name: true } } },
    }),
    db.studentFee.count({ where }),
    db.feeStructure.findMany({ where: { organizationId, deletedAt: null }, orderBy: { createdAt: "desc" }, take: 10, include: { _count: { select: { studentFees: true } } } }),
    canWrite ? db.academicYear.findMany({ where: { organizationId }, orderBy: { startDate: "desc" }, select: { id: true, name: true } }) : [],
    canWrite ? db.term.findMany({ where: { organizationId }, select: { id: true, name: true, academicYearId: true } }) : [],
    canWrite ? db.schoolClass.findMany({ where: { organizationId, deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : [],
    db.payment.findMany({
      where: { organizationId, paidAt: { gte: months6[0] } },
      select: { amount: true, method: true, paidAt: true },
      orderBy: { paidAt: "asc" },
    }),
    db.studentFee.aggregate({
      where: { organizationId, status: { in: ["UNPAID", "PARTIAL"] } },
      _sum: { amountDue: true, discount: true, scholarship: true, amountPaid: true },
      _count: true,
    }),
    db.studentFee.groupBy({ by: ["status"], where: { organizationId }, _count: true }),
    db.studentFee.count({ where: { organizationId } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const qs = (p: number) => `/school/fees?${new URLSearchParams({ ...(status ? { status } : {}), page: String(p) })}`;

  const collectedByMonth = new Map<string, number>();
  const methodTotals = new Map<string, number>();
  let collectedMonth = new Prisma.Decimal(0);
  let collected6m = 0;
  for (const p of payments6m) {
    const amt = Number(p.amount);
    collectedByMonth.set(monthKey(p.paidAt), (collectedByMonth.get(monthKey(p.paidAt)) ?? 0) + amt);
    collected6m += amt;
    if (p.paidAt >= monthStart) {
      collectedMonth = collectedMonth.plus(p.amount);
      methodTotals.set(p.method, (methodTotals.get(p.method) ?? 0) + amt);
    }
  }
  const collectionTrend = months6.map((m) => ({
    label: `${m.toLocaleString("en", { month: "short" })} '${String(m.getFullYear()).slice(2)}`,
    amount: Math.round(collectedByMonth.get(monthKey(m)) ?? 0),
  }));
  const collectionSpark = collectionTrend.map((t) => t.amount);
  const methods = [...methodTotals.entries()]
    .map(([method, amount]) => ({ method, amount: Math.round(amount) }))
    .sort((a, b) => b.amount - a.amount);

  const fs = feeAgg._sum;
  const outstanding = dec(fs.amountDue).minus(dec(fs.discount)).minus(dec(fs.scholarship)).minus(dec(fs.amountPaid));
  const countOf = (s: string) => statusCounts.find((x) => x.status === s)?._count ?? 0;
  const paidCount = countOf("PAID");
  const waivedCount = countOf("WAIVED");

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="School command deck"
        title={
          <>
            School fees
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {org.name}</span>
          </>
        }
        subtitle="Fee structures, invoiced balances and payment collection."
        actions={
          <>
            {can("students:read") && (
              <Button size="sm" variant="secondary" className="gap-1.5" render={<Link href="/school/students" />}>
                Students
              </Button>
            )}
            {canWrite && structures.length > 0 && (
              <Button size="sm" className="gap-1.5" render={<Link href="#accounts" />}>
                <Wallet className="size-4" /> Collect payment
              </Button>
            )}
          </>
        }
        stats={
          <>
            <HeroStat
              label="Collected this month"
              value={money(collectedMonth)}
              hint={`${money(collected6m)} over 6 months`}
              spark={collectionSpark}
            />
            <HeroStat
              label="Outstanding"
              value={money(outstanding)}
              hint={`${feeAgg._count.toLocaleString()} unpaid accounts`}
            />
            <HeroStat
              label="Fee records"
              value={feeTotal.toLocaleString()}
              hint={`${paidCount.toLocaleString()} fully paid · ${waivedCount.toLocaleString()} waived`}
            />
            <HeroStat
              label="This month payments"
              value={payments6m.filter((p) => p.paidAt >= monthStart).length.toLocaleString()}
              hint="receipts recorded"
            />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          {can("students:read") && <QuickAction href="/school/students">Students</QuickAction>}
          {can("teachers:read") && <QuickAction href="/school/teachers">Teachers</QuickAction>}
          {can("academics:read") && <QuickAction href="/school/academics">Academics</QuickAction>}
          {can("attendance:read") && <QuickAction href="/school/attendance">Attendance</QuickAction>}
          {can("exams:read") && <QuickAction href="/school/examinations">Examinations</QuickAction>}
          <QuickAction href="/school/fees">Fees</QuickAction>
        </div>
      </DeckHero>

      <SchoolScene className="h-28 w-full overflow-hidden rounded-2xl border bg-gradient-to-r from-accent/60 via-transparent to-transparent sm:h-32" />

      {/* ── Bento analytics ───────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-3">
        <DeckCard
          index="01 / Collections"
          title="Collection trend"
          subtitle="Fees collected over the last 6 months"
          action={
            <Badge variant="secondary" className="tabular-nums">
              {money(collectedMonth)} this month
            </Badge>
          }
          className="lg:col-span-2"
        >
          <CollectionTrendChart data={collectionTrend} />
          <div className="mt-3 grid grid-cols-3 gap-2">
            <MiniStat label="This month" value={money(collectedMonth)} tone="good" />
            <MiniStat label="6-month total" value={money(collected6m)} />
            <MiniStat label="Monthly avg" value={money(Math.round(collected6m / 6))} />
          </div>
        </DeckCard>

        <DeckCard index="02 / Methods" title="Payment methods" subtitle="This month's collections by method">
          {methods.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No payments recorded this month.</p>
          ) : (
            <MethodDonut data={methods} />
          )}
        </DeckCard>

        <DeckCard index="03 / Portfolio" title="Account status" subtitle="All fee records by status">
          <div className="grid grid-cols-2 gap-3">
            <MiniStat label="Unpaid" value={countOf("UNPAID").toLocaleString()} tone={countOf("UNPAID") > 0 ? "warn" : "default"} />
            <MiniStat label="Partial" value={countOf("PARTIAL").toLocaleString()} tone={countOf("PARTIAL") > 0 ? "warn" : "default"} />
            <MiniStat label="Paid" value={paidCount.toLocaleString()} tone="good" />
            <MiniStat label="Waived" value={waivedCount.toLocaleString()} />
          </div>
          <div className="mt-4 rounded-xl bg-muted/60 px-3.5 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Outstanding balance</p>
            <p className="mt-1 text-lg font-semibold tabular-nums tracking-tight text-destructive">{money(outstanding)}</p>
          </div>
        </DeckCard>
      </div>

      {/* ── Accounts + setup ──────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <DeckCard
          index="04 / Accounts"
          title="Student fee accounts"
          subtitle={`${total.toLocaleString()} record${total === 1 ? "" : "s"}${status ? ` · filtered: ${status.toLowerCase()}` : ""}`}
          bodyClassName="p-0"
        >
          <div id="accounts" className="flex flex-wrap items-center gap-2 border-b p-4">
            {[undefined, "UNPAID", "PARTIAL", "PAID"].map((s) => (
              <Button key={s ?? "all"} size="sm" variant={s === status ? "default" : "outline"} render={<Link href={s ? `/school/fees?status=${s}` : "/school/fees"} />}>
                {s ? s.toLowerCase() : "All"}
              </Button>
            ))}
          </div>

          {fees.length === 0 ? (
            <p className="p-10 text-center text-sm text-muted-foreground">
              {status ? "No fee records match this filter." : "No fee records. Create a fee structure to assign fees to enrolled students."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Fee</TableHead><TableHead className="text-right">Due</TableHead><TableHead className="text-right">Paid</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
                <TableBody>
                  {fees.map((f) => {
                    const net = f.amountDue.minus(f.discount).minus(f.scholarship);
                    const outstandingFee = net.minus(f.amountPaid);
                    const name = `${f.student.lastName} ${f.student.firstName}`;
                    return (
                      <TableRow key={f.id}>
                        <TableCell><div className="font-medium">{name}</div><div className="font-mono text-xs text-muted-foreground">{f.student.admissionNumber}</div></TableCell>
                        <TableCell>{f.feeStructure.name}</TableCell>
                        <TableCell className="text-right tabular-nums">{money(net)}</TableCell>
                        <TableCell className="text-right tabular-nums">{money(f.amountPaid)}</TableCell>
                        <TableCell><Badge variant={STATUS_VARIANT[f.status] ?? "secondary"}>{f.status.toLowerCase()}</Badge></TableCell>
                        <TableCell>{canWrite && outstandingFee.gt(0) && f.status !== "WAIVED" && <PaymentButton studentFeeId={f.id} outstanding={outstandingFee.toString()} label={name} />}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {pages > 1 && (
            <div className="flex items-center justify-between border-t px-5 py-3 text-sm">
              <span className="text-muted-foreground">Page {page} of {pages}</span>
              <div className="flex gap-2">
                {page > 1 && <Button variant="outline" size="sm" render={<Link href={qs(page - 1)} />}>Previous</Button>}
                {page < pages && <Button variant="outline" size="sm" render={<Link href={qs(page + 1)} />}>Next</Button>}
              </div>
            </div>
          )}
        </DeckCard>

        <div className="space-y-4">
          {canWrite && (
            <DeckCard index="05 / Setup" title="New fee structure" subtitle="Define an invoice template">
              <FeeStructureForm years={years} terms={terms} classes={classes} />
            </DeckCard>
          )}
          <DeckCard index="06 / Templates" title="Fee structures" subtitle="Latest templates and usage">
            {structures.length === 0 ? (
              <p className="text-sm text-muted-foreground">None yet.</p>
            ) : (
              <ul className="divide-y">
                {structures.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="truncate font-medium">{s.name}</span>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{money(s.amount)} · {s._count.studentFees}</span>
                  </li>
                ))}
              </ul>
            )}
          </DeckCard>
        </div>
      </div>
    </div>
  );
}
