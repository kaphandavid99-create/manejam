import { requirePlatformAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { AdminPageHeader, AdminStatusBadge, EmptyState, StatCard, TableCard } from "@/components/admin/ui";
import { RefundPaymentButton } from "@/components/admin/voting-actions";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatMoney } from "@/lib/utilities/format";
import { Prisma } from "@/generated/prisma/client";

export const metadata = { title: "Vote transactions" };

type Search = { status?: string; page?: string };
const PAGE_SIZE = 25;
const STATUSES = ["PENDING", "SUCCEEDED", "FAILED", "EXPIRED", "REFUNDED"] as const;

export default async function AdminVotingTransactions({ searchParams }: { searchParams: Promise<Search> }) {
  await requirePlatformAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const status = STATUSES.includes(sp.status as (typeof STATUSES)[number]) ? (sp.status as (typeof STATUSES)[number]) : undefined;

  const where: Prisma.VotingPaymentWhereInput = status ? { status } : {};
  const [payments, total, agg] = await Promise.all([
    db.votingPayment.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      select: {
        id: true, reference: true, amount: true, currency: true, votesQuantity: true,
        commissionAmount: true, organizerAmount: true, provider: true, status: true,
        failureReason: true, createdAt: true, paidAt: true,
        organization: { select: { name: true } },
        event: { select: { title: true, slug: true } },
      },
    }),
    db.votingPayment.count({ where }),
    db.votingPayment.groupBy({
      by: ["status"], where: { status: "SUCCEEDED" },
      _sum: { amount: true, commissionAmount: true, organizerAmount: true }, _count: { _all: true },
    }),
  ]);

  const succeeded = agg[0];
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (p: number) => `/admin/voting/transactions?${new URLSearchParams({ ...(status ? { status } : {}), page: String(p) })}`;

  return (
    <div className="space-y-6">
      <AdminPageHeader title="Vote transactions" description={`${total} payment records.`} />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Succeeded payments" value={succeeded?._count._all ?? 0} />
        <StatCard label="Gross collected" value={formatMoney(succeeded?._sum.amount ?? 0, payments[0]?.currency ?? "XAF")} />
        <StatCard label="Commission earned" value={formatMoney(succeeded?._sum.commissionAmount ?? 0, payments[0]?.currency ?? "XAF")} />
      </div>

      <form className="flex flex-wrap gap-2" action="/admin/voting/transactions">
        <select name="status" defaultValue={status ?? ""} className="h-9 rounded-lg border bg-transparent px-2 text-sm">
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s.toLowerCase()}</option>)}
        </select>
        <button type="submit" className="h-9 rounded-lg border px-3 text-sm">Filter</button>
      </form>

      {payments.length === 0 ? <EmptyState>No transactions found.</EmptyState> : (
        <TableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead><TableHead>Organizer</TableHead><TableHead>Event</TableHead>
                <TableHead>Amount</TableHead><TableHead>Votes</TableHead><TableHead>Commission</TableHead>
                <TableHead>Provider</TableHead><TableHead>Status</TableHead><TableHead>Date</TableHead><TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-xs">{p.reference}{p.failureReason && <div className="text-muted-foreground">{p.failureReason}</div>}</TableCell>
                  <TableCell>{p.organization.name}</TableCell>
                  <TableCell className="max-w-40 truncate">{p.event.title}</TableCell>
                  <TableCell>{formatMoney(p.amount, p.currency)}</TableCell>
                  <TableCell>{p.votesQuantity}</TableCell>
                  <TableCell>{formatMoney(p.commissionAmount, p.currency)}</TableCell>
                  <TableCell className="text-xs">{p.provider}</TableCell>
                  <TableCell><AdminStatusBadge status={p.status} /></TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(p.paidAt ?? p.createdAt)}</TableCell>
                  <TableCell className="text-right">{p.status === "SUCCEEDED" && <RefundPaymentButton paymentId={p.id} />}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Page {page} of {pages}</span>
          <div className="flex gap-2">
            {page > 1 && <Button variant="outline" size="sm" render={<a href={href(page - 1)} />}>Previous</Button>}
            {page < pages && <Button variant="outline" size="sm" render={<a href={href(page + 1)} />}>Next</Button>}
          </div>
        </div>
      )}
    </div>
  );
}
