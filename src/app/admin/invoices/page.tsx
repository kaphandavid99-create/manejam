import Link from "next/link";
import { db } from "@/lib/db";
import { InvoiceStatus } from "@/generated/prisma/enums";
import { formatDate, formatMoney } from "@/lib/utilities/format";
import { AdminPageHeader, AdminStatusBadge, EmptyState, TableCard } from "@/components/admin/ui";
import { MarkPaidButton } from "@/components/admin/admin-controls";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata = { title: "Invoices" };

const FILTERS = ["ALL", ...Object.values(InvoiceStatus)] as const;

export default async function AdminInvoices({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const raw = (await searchParams).status?.toUpperCase();
  const status = (Object.values(InvoiceStatus) as string[]).includes(raw ?? "") ? (raw as InvoiceStatus) : undefined;

  const invoices = await db.invoice.findMany({
    where: status ? { status } : {},
    orderBy: { issuedAt: "desc" },
    take: 100,
    include: { organization: { select: { name: true } } },
  });

  const href = (s?: string) => `/admin/invoices${s ? `?status=${s}` : ""}`;

  return (
    <div className="space-y-6">
      <AdminPageHeader title="Invoices" description="Subscription billing across all organizations." />

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Button
            key={f}
            size="sm"
            variant={f === "ALL" ? (!status ? "default" : "outline") : status === f ? "default" : "outline"}
            render={<Link href={href(f === "ALL" ? undefined : f)} />}
          >
            {f === "ALL" ? "All" : f.toLowerCase()}
          </Button>
        ))}
      </div>

      {invoices.length === 0 ? (
        <EmptyState>No invoices{status ? ` with status “${status.toLowerCase()}”` : ""} yet.</EmptyState>
      ) : (
        <TableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>Organization</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Period</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Issued</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map((i) => (
                <TableRow key={i.id}>
                  <TableCell className="font-mono text-xs">{i.number}</TableCell>
                  <TableCell className="font-medium">{i.organization.name}</TableCell>
                  <TableCell className="capitalize">{i.paymentMethod ? i.paymentMethod.replace("_", " ").toLowerCase() : "—"}</TableCell>
                  <TableCell className="capitalize">{i.period?.toLowerCase() ?? "—"}</TableCell>
                  <TableCell className="text-right font-medium">{formatMoney(i.amount.toString(), i.currency)}</TableCell>
                  <TableCell><AdminStatusBadge status={i.status} /></TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(i.issuedAt)}</TableCell>
                  <TableCell className="text-right">
                    {i.status === "OPEN" && <MarkPaidButton id={i.id} />}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      )}
    </div>
  );
}
