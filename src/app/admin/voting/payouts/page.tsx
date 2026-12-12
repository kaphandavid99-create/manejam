import { requirePlatformAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { AdminPageHeader, AdminStatusBadge, EmptyState, TableCard } from "@/components/admin/ui";
import { PayoutActions } from "@/components/admin/voting-actions";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatMoney } from "@/lib/utilities/format";
import { Prisma } from "@/generated/prisma/client";

export const metadata = { title: "Voting payouts" };

type Search = { status?: string };
const STATUSES = ["PENDING", "APPROVED", "PAID", "REJECTED", "CANCELLED"] as const;

export default async function AdminVotingPayouts({ searchParams }: { searchParams: Promise<Search> }) {
  await requirePlatformAdmin();
  const sp = await searchParams;
  const status = STATUSES.includes(sp.status as (typeof STATUSES)[number]) ? (sp.status as (typeof STATUSES)[number]) : undefined;

  const where: Prisma.PayoutRequestWhereInput = status ? { status } : {};
  const payouts = await db.payoutRequest.findMany({
    where, orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 100,
    select: {
      id: true, amount: true, currency: true, method: true, status: true, reference: true,
      details: true, note: true, createdAt: true, processedAt: true,
      organization: { select: { name: true } },
      requestedBy: { select: { email: true } },
    },
  });

  return (
    <div className="space-y-6">
      <AdminPageHeader title="Voting payouts" description="Organizer withdrawal requests. Approve, reject or mark as paid." />

      <form className="flex flex-wrap gap-2" action="/admin/voting/payouts">
        <select name="status" defaultValue={status ?? ""} className="h-9 rounded-lg border bg-transparent px-2 text-sm">
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s.toLowerCase()}</option>)}
        </select>
        <button type="submit" className="h-9 rounded-lg border px-3 text-sm">Filter</button>
      </form>

      {payouts.length === 0 ? <EmptyState>No payout requests.</EmptyState> : (
        <TableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Organizer</TableHead><TableHead>Amount</TableHead><TableHead>Method</TableHead>
                <TableHead>Details</TableHead><TableHead>Requested</TableHead><TableHead>Status</TableHead>
                <TableHead>Reference</TableHead><TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payouts.map((p) => {
                const d = (p.details ?? {}) as { phone?: string; accountName?: string; accountNumber?: string; bankName?: string };
                return (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.organization.name}<div className="text-xs font-normal text-muted-foreground">{p.requestedBy?.email ?? ""}</div></TableCell>
                    <TableCell>{formatMoney(p.amount, p.currency)}</TableCell>
                    <TableCell className="text-xs">{p.method.replace("_", " ").toLowerCase()}</TableCell>
                    <TableCell className="max-w-44 truncate text-xs text-muted-foreground">
                      {d.phone ?? [d.accountName, d.accountNumber, d.bankName].filter(Boolean).join(" · ") ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(p.createdAt)}</TableCell>
                    <TableCell><AdminStatusBadge status={p.status} /></TableCell>
                    <TableCell className="font-mono text-xs">{p.reference ?? "—"}</TableCell>
                    <TableCell className="text-right"><PayoutActions payoutId={p.id} status={p.status} /></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableCard>
      )}
    </div>
  );
}
