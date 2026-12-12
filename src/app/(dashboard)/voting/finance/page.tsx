import Link from "next/link";
import { requireTenant } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/permissions";
import { getFinanceData } from "@/app/(dashboard)/voting/finance/actions";
import { PayoutForm, PayoutList } from "@/components/voting/finance-panel";
import { formatMoney, formatDate, lastNDays } from "@/lib/utilities/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DeckCard, DeckHero, HeroStat, MiniStat, QuickAction } from "@/components/dashboard/deck";

export const metadata = { title: "Voting wallet" };

const ENTRY_LABELS: Record<string, string> = {
  VOTE_CREDIT: "Vote sale",
  PAYOUT_DEBIT: "Payout",
  PAYOUT_REVERSAL: "Payout reversal",
  REFUND_DEBIT: "Refund",
  ADJUSTMENT: "Adjustment",
};

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default async function VotingFinancePage() {
  const { organizationId, organization, role } = await requireTenant("voting:finance");
  const canManage = roleHasPermission(role, "voting:finance");
  const canWrite = roleHasPermission(role, "voting:write");
  const { wallet, totalPaidOut, pendingPayouts, entries, payouts, stats } = await getFinanceData(organizationId);

  const currency = wallet?.currency ?? organization.currency;
  const locale = organization.locale;
  const lifetime = wallet?.lifetimeEarned ?? 0;
  const settled = stats.filter((s) => s.status === "SUCCEEDED");
  const settledPayments = settled.reduce((s, r) => s + (r._count._all ?? 0), 0);
  const gross = settled.reduce((s, r) => s + Number(r._sum.amount ?? 0), 0);
  const commission = settled.reduce((s, r) => s + Number(r._sum.commissionAmount ?? 0), 0);
  const net = settled.reduce((s, r) => s + Number(r._sum.organizerAmount ?? 0), 0);

  // Sparkline: daily net wallet activity over the last 14 days.
  const days14 = lastNDays(14);
  const activityByDay = new Map<string, number>();
  for (const e of entries) {
    const k = dayKey(e.createdAt);
    activityByDay.set(k, (activityByDay.get(k) ?? 0) + Number(e.amount));
  }
  const activitySpark = days14.map((d) => activityByDay.get(dayKey(d)) ?? 0);

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="Voting command deck"
        title="Voting wallet & payouts"
        subtitle="Track organizer earnings, request withdrawals and audit the wallet ledger."
        actions={
          <>
            <Button size="sm" variant="outline" className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white" render={<Link href="/voting" />}>
              All events
            </Button>
            {canWrite && (
              <Button size="sm" className="gap-1.5" render={<Link href="/voting/new" />}>
                + New voting event
              </Button>
            )}
          </>
        }
        stats={
          <>
            <HeroStat
              label="Available balance"
              value={formatMoney(wallet?.availableBalance ?? 0, currency, locale)}
              hint="Ready to withdraw"
            />
            <HeroStat
              label="Pending balance"
              value={formatMoney(wallet?.pendingBalance ?? 0, currency, locale)}
              hint="Awaiting settlement"
            />
            <HeroStat
              label="Lifetime earnings"
              value={formatMoney(lifetime, currency, locale)}
              hint={`${settledPayments.toLocaleString()} settled payment${settledPayments === 1 ? "" : "s"}`}
              spark={activitySpark}
            />
            <HeroStat
              label="Total paid out"
              value={formatMoney(totalPaidOut, currency, locale)}
              hint={
                Number(pendingPayouts) > 0
                  ? `${formatMoney(pendingPayouts, currency, locale)} in open requests`
                  : "No open payout requests"
              }
            />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          <QuickAction href="/voting">All events</QuickAction>
          {canWrite && <QuickAction href="/voting/new">New event</QuickAction>}
          <QuickAction href="/voting/finance">Finance</QuickAction>
        </div>
      </DeckHero>

      {/* ── Bento finance grid ────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-3">
        <DeckCard
          index="01 / Revenue"
          title="Revenue breakdown"
          subtitle="Settled vote payments"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <MiniStat label="Gross revenue" value={formatMoney(gross, currency, locale)} />
            <MiniStat label="Commission" value={formatMoney(commission, currency, locale)} />
            <MiniStat label="Net earnings" value={formatMoney(net, currency, locale)} tone="good" />
          </div>
          {Number(pendingPayouts) > 0 && (
            <p className="mt-3 text-xs text-muted-foreground">
              In payout requests: <strong>{formatMoney(pendingPayouts, currency, locale)}</strong>
            </p>
          )}
        </DeckCard>

        <DeckCard
          index="02 / Payouts"
          title="Payout requests"
          subtitle={`${payouts.length} recent`}
        >
          <PayoutList
            payouts={payouts.map((p) => ({ ...p, amount: p.amount.toString(), createdAt: p.createdAt.toISOString(), processedAt: p.processedAt?.toISOString() ?? null }))}
            canManage={canManage}
            timezone={organization.timezone}
          />
        </DeckCard>

        <DeckCard
          index="03 / Ledger"
          title="Wallet ledger"
          subtitle="Last 100 entries"
          className="lg:col-span-3"
          bodyClassName="p-0"
        >
          {entries.length === 0 ? (
            <p className="p-10 text-center text-sm text-muted-foreground">No wallet activity yet. Earnings appear here after paid votes settle.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead><TableHead>Type</TableHead><TableHead>Reference</TableHead>
                    <TableHead>Memo</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entries.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="text-xs text-muted-foreground">{formatDate(e.createdAt, organization.timezone)}</TableCell>
                      <TableCell>{ENTRY_LABELS[e.type] ?? e.type.toLowerCase()}</TableCell>
                      <TableCell className="font-mono text-xs">{e.reference ?? "—"}</TableCell>
                      <TableCell className="max-w-48 truncate text-xs text-muted-foreground">{e.memo ?? "—"}</TableCell>
                      <TableCell>{e.available ? <Badge variant="secondary">settled</Badge> : <Badge variant="outline">pending</Badge>}</TableCell>
                      <TableCell className={`text-right font-medium ${Number(e.amount) >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                        {Number(e.amount) >= 0 ? "+" : ""}{formatMoney(e.amount, e.currency, organization.locale)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </DeckCard>
      </div>

      {canManage && (
        <DeckCard
          index="04 / Withdraw"
          title="Request a payout"
          subtitle="Mobile money or bank transfer — reviewed by the platform team"
        >
          <PayoutForm available={String(wallet?.availableBalance ?? 0)} currency={currency} />
        </DeckCard>
      )}
    </div>
  );
}
