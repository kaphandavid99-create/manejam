import { db } from "@/lib/db";
import { formatDate } from "@/lib/utilities/format";
import { AdminPageHeader, AdminStatusBadge, EmptyState, TableCard } from "@/components/admin/ui";
import { OrgControls } from "@/components/admin/admin-controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata = { title: "Organizations" };

export default async function AdminOrganizations({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const [orgs, plans] = await Promise.all([
    db.organization.findMany({
      where: {
        deletedAt: null,
        ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { slug: { contains: q, mode: "insensitive" } }] } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { subscription: { include: { plan: true } }, _count: { select: { members: true } } },
    }),
    db.subscriptionPlan.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { code: true, name: true } }),
  ]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Organizations"
        description={q ? `${orgs.length} result${orgs.length === 1 ? "" : "s"} for “${q}”` : "All workspaces on the platform."}
      />

      <form className="flex flex-wrap gap-2" action="/admin/organizations">
        <Input name="q" defaultValue={q} placeholder="Search name or slug" className="sm:max-w-xs" />
        <Button type="submit" variant="secondary">Search</Button>
        {q && <Button variant="ghost" render={<a href="/admin/organizations" />}>Clear</Button>}
      </form>

      {orgs.length === 0 ? (
        <EmptyState>{q ? "No organizations match your search." : "No organizations found."}</EmptyState>
      ) : (
        <TableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Organization</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead className="text-right">Members</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orgs.map((o) => (
                <TableRow key={o.id}>
                  <TableCell>
                    <p className="font-medium">{o.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">{o.slug}</p>
                  </TableCell>
                  <TableCell className="capitalize">{o.type.toLowerCase()}</TableCell>
                  <TableCell><AdminStatusBadge status={o.status} /></TableCell>
                  <TableCell>
                    {o.subscription ? (
                      <div className="leading-tight">
                        <p>{o.subscription.plan.name}</p>
                        <p className="text-xs text-muted-foreground">{o.subscription.status.toLowerCase()}</p>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">No plan</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">{o._count.members}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(o.createdAt)}</TableCell>
                  <TableCell><OrgControls id={o.id} status={o.status} plans={plans} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      )}
    </div>
  );
}
