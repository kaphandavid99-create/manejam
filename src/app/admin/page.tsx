import Link from "next/link";
import { Banknote, Building2, CreditCard, Receipt, Users, Wallet, type LucideIcon } from "lucide-react";
import { db } from "@/lib/db";
import { formatDate, formatMoney } from "@/lib/utilities/format";
import { AdminPageHeader, AdminStatusBadge, CardSection, EmptyState, StatCard } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata = { title: "Overview" };

export default async function AdminOverview() {
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  const [orgCount, suspendedCount, userCount, subs, openAgg, openInvoices, recent, paidMonth] = await Promise.all([
    db.organization.count({ where: { deletedAt: null } }),
    db.organization.count({ where: { deletedAt: null, status: "SUSPENDED" } }),
    db.user.count(),
    db.subscription.findMany({ select: { status: true, plan: { select: { priceMonthly: true, currency: true } } } }),
    db.invoice.aggregate({ where: { status: "OPEN" }, _count: { _all: true }, _sum: { amount: true } }),
    db.invoice.findMany({
      where: { status: "OPEN" }, orderBy: { issuedAt: "desc" }, take: 6,
      select: { id: true, number: true, amount: true, currency: true, issuedAt: true, organization: { select: { name: true } } },
    }),
    db.organization.findMany({
      orderBy: { createdAt: "desc" }, take: 8,
      select: { id: true, name: true, type: true, status: true, createdAt: true, _count: { select: { members: true } } },
    }),
    db.invoice.findMany({ where: { status: "PAID", paidAt: { gte: monthStart } }, select: { amount: true, currency: true } }),
  ]);

  const activeSubs = subs.filter((s) => s.status === "ACTIVE");
  const trialing = subs.filter((s) => s.status === "TRIALING").length;
  const pastDue = subs.filter((s) => s.status === "PAST_DUE").length;
  const mrr = activeSubs.reduce((sum, s) => sum + Number(s.plan.priceMonthly), 0);
  const currency = activeSubs[0]?.plan.currency ?? paidMonth[0]?.currency ?? "XAF";
  const collected = paidMonth.reduce((sum, i) => sum + Number(i.amount), 0);

  const stats: { label: string; value: React.ReactNode; hint?: string; icon: LucideIcon }[] = [
    { label: "Organizations", value: orgCount, hint: `${suspendedCount} suspended`, icon: Building2 },
    { label: "Users", value: userCount, icon: Users },
    { label: "Active subscriptions", value: activeSubs.length, hint: `${trialing} trialing · ${pastDue} past due`, icon: CreditCard },
    { label: "Open invoices", value: openAgg._count._all, hint: formatMoney(openAgg._sum.amount ?? 0, currency), icon: Receipt },
    { label: "Est. MRR", value: formatMoney(mrr, currency), icon: Banknote },
    { label: "Collected this month", value: formatMoney(collected, currency), icon: Wallet },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader title="Overview" description="Platform-wide metrics and recent activity." />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {stats.map((s) => <StatCard key={s.label} {...s} />)}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <CardSection
          title="Recent signups"
          description="Newest organizations on the platform."
          className="lg:col-span-2"
          action={<Button variant="outline" size="sm" render={<Link href="/admin/organizations" />}>View all</Button>}
        >
          {recent.length === 0 ? (
            <EmptyState>No organizations yet.</EmptyState>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Organization</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Members</TableHead>
                  <TableHead>Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recent.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-medium">{o.name}</TableCell>
                    <TableCell className="capitalize">{o.type.toLowerCase()}</TableCell>
                    <TableCell><AdminStatusBadge status={o.status} /></TableCell>
                    <TableCell className="text-right">{o._count.members}</TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(o.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardSection>

        <CardSection
          title="Open invoices"
          description="Unpaid invoices, newest first."
          action={<Button variant="outline" size="sm" render={<Link href="/admin/invoices" />}>View all</Button>}
        >
          {openInvoices.length === 0 ? (
            <EmptyState>Nothing outstanding.</EmptyState>
          ) : (
            <ul className="divide-y">
              {openInvoices.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{i.organization.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">{i.number}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">{formatMoney(i.amount.toString(), i.currency)}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(i.issuedAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardSection>
      </div>
    </div>
  );
}
