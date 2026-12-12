import { db } from "@/lib/db";
import { AdminPageHeader, EmptyState, TableCard } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata = { title: "Audit log" };

export default async function AdminAudit({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const logs = await db.auditLog.findMany({
    where: q
      ? { OR: [{ action: { contains: q, mode: "insensitive" } }, { entity: { contains: q, mode: "insensitive" } }] }
      : {},
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { user: { select: { email: true } }, organization: { select: { name: true } } },
  });

  return (
    <div className="space-y-6">
      <AdminPageHeader title="Audit log" description="Latest 100 platform events." />

      <form className="flex flex-wrap gap-2" action="/admin/audit">
        <Input name="q" defaultValue={q} placeholder="Filter by action or entity" className="sm:max-w-xs" />
        <Button type="submit" variant="secondary">Filter</Button>
        {q && <Button variant="ghost" render={<a href="/admin/audit" />}>Clear</Button>}
      </form>

      {logs.length === 0 ? (
        <EmptyState>{q ? "No events match your filter." : "No entries."}</EmptyState>
      ) : (
        <TableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>Organization</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {l.createdAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                  </TableCell>
                  <TableCell className="max-w-48 truncate">{l.user?.email ?? "system"}</TableCell>
                  <TableCell><span className="font-mono text-xs">{l.action}</span></TableCell>
                  <TableCell className="text-muted-foreground">
                    {l.entity ? `${l.entity}${l.entityId ? ` · ${l.entityId.slice(0, 8)}` : ""}` : "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{l.organization?.name ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      )}
    </div>
  );
}
