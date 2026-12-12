import Link from "next/link";
import { Vote, Users, Banknote, Wallet, AlertTriangle, Receipt } from "lucide-react";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/utilities/format";
import { AdminPageHeader, AdminStatusBadge, CardSection, EmptyState, StatCard, TableCard } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata = { title: "Voting" };

export default async function AdminVotingOverview() {
  const [eventsByStatus, totalVotes, votesBySource, paymentAgg, pendingPayouts, failedPayments, recentEvents, topOrgs] = await Promise.all([
    db.votingEvent.groupBy({ by: ["status"], _count: { _all: true } }),
    db.vote.aggregate({ _sum: { quantity: true }, _count: { _all: true } }),
    db.vote.groupBy({ by: ["source"], _sum: { quantity: true } }),
    db.votingPayment.groupBy({
      by: ["status"],
      _sum: { amount: true, commissionAmount: true, organizerAmount: true },
      _count: { _all: true },
    }),
    db.payoutRequest.aggregate({ where: { status: { in: ["PENDING", "APPROVED"] } }, _sum: { amount: true }, _count: { _all: true } }),
    db.votingPayment.count({ where: { status: { in: ["FAILED", "EXPIRED"] } } }),
    db.votingEvent.findMany({
      orderBy: { createdAt: "desc" }, take: 8,
      select: { id: true, title: true, status: true, mode: true, createdAt: true, organization: { select: { name: true } } },
    }),
    db.votingEvent.groupBy({ by: ["organizationId"], _count: { _all: true } }),
  ]);

  const orgIds = topOrgs.sort((a, b) => b._count._all - a._count._all).slice(0, 5).map((o) => o.organizationId);
  const orgs = await db.organization.findMany({ where: { id: { in: orgIds } }, select: { id: true, name: true } });
  const orgName = new Map(orgs.map((o) => [o.id, o.name]));
  const topOrgsSorted = topOrgs.sort((a, b) => b._count._all - a._count._all).slice(0, 5);

  const statusCount = (s: string) => eventsByStatus.find((e) => e.status === s)?._count._all ?? 0;
  const succeeded = paymentAgg.filter((p) => p.status === "SUCCEEDED");
  const gross = succeeded.reduce((s, p) => s + Number(p._sum.amount ?? 0), 0);
  const commission = succeeded.reduce((s, p) => s + Number(p._sum.commissionAmount ?? 0), 0);
  const organizerNet = succeeded.reduce((s, p) => s + Number(p._sum.organizerAmount ?? 0), 0);
  const freeQty = votesBySource.find((v) => v.source === "FREE")?._sum.quantity ?? 0;
  const paidQty = votesBySource.find((v) => v.source === "PAID")?._sum.quantity ?? 0;
  const currency = "XAF";

  const stats = [
    { label: "Voting events", value: eventsByStatus.reduce((s, e) => s + e._count._all, 0), hint: `${statusCount("PUBLISHED")} live · ${statusCount("SUSPENDED")} suspended`, icon: Vote },
    { label: "Total votes cast", value: totalVotes._sum.quantity ?? 0, hint: `${totalVotes._count._all} ballots · ${freeQty} free / ${paidQty} paid`, icon: Users },
    { label: "Gross vote revenue", value: formatMoney(gross, currency), icon: Banknote },
    { label: "Platform commission", value: formatMoney(commission, currency), icon: Wallet },
    { label: "Organizer earnings", value: formatMoney(organizerNet, currency), icon: Receipt },
    { label: "Pending payouts", value: formatMoney(pendingPayouts._sum.amount ?? 0, currency), hint: `${pendingPayouts._count._all} requests`, icon: AlertTriangle },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader title="Voting" description="Voting module metrics across all organizations.">
        <div className="flex gap-2">
          <Button variant="outline" size="sm" render={<Link href="/admin/voting/settings" />}>Settings</Button>
          <Button variant="outline" size="sm" render={<Link href="/admin/voting/events" />}>All events</Button>
        </div>
      </AdminPageHeader>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {stats.map((s) => <StatCard key={s.label} {...s} />)}
      </div>

      {failedPayments > 0 && (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-amber-700 dark:text-amber-400">
          {failedPayments} failed or expired vote payments — review in <Link href="/admin/voting/transactions" className="underline">transactions</Link>.
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <CardSection title="Recent events" action={<Button variant="outline" size="sm" render={<Link href="/admin/voting/events" />}>View all</Button>}>
          {recentEvents.length === 0 ? <EmptyState>No voting events yet.</EmptyState> : (
            <TableCard>
              <Table>
                <TableHeader><TableRow><TableHead>Event</TableHead><TableHead>Organizer</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                <TableBody>
                  {recentEvents.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="font-medium">{e.title}<div className="font-mono text-xs text-muted-foreground">{e.mode.toLowerCase()}</div></TableCell>
                      <TableCell>{e.organization.name}</TableCell>
                      <TableCell><AdminStatusBadge status={e.status} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableCard>
          )}
        </CardSection>

        <CardSection title="Top organizers" action={<Button variant="outline" size="sm" render={<Link href="/admin/voting/events" />}>View events</Button>}>
          {topOrgs.length === 0 ? <EmptyState>No voting activity yet.</EmptyState> : (
            <ul className="divide-y">
              {topOrgsSorted.map((o) => (
                <li key={o.organizationId} className="flex items-center justify-between py-2.5 text-sm first:pt-0 last:pb-0">
                  <span className="font-medium">{orgName.get(o.organizationId) ?? "Unknown"}</span>
                  <span className="text-muted-foreground">{o._count._all} event(s)</span>
                </li>
              ))}
            </ul>
          )}
        </CardSection>
      </div>
    </div>
  );
}
