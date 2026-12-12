import Link from "next/link";
import { requirePlatformAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { AdminPageHeader, AdminStatusBadge, EmptyState, TableCard } from "@/components/admin/ui";
import { SuspendEventButton } from "@/components/admin/voting-actions";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/utilities/format";
import { Prisma } from "@/generated/prisma/client";

export const metadata = { title: "Voting events" };

type Search = { status?: string; q?: string; page?: string };
const PAGE_SIZE = 25;

export default async function AdminVotingEvents({ searchParams }: { searchParams: Promise<Search> }) {
  await requirePlatformAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = sp.q?.trim().slice(0, 100) ?? "";
  const statuses = ["DRAFT", "PUBLISHED", "PAUSED", "CLOSED", "SUSPENDED", "ARCHIVED"] as const;
  const status = statuses.includes(sp.status as (typeof statuses)[number]) ? (sp.status as (typeof statuses)[number]) : undefined;

  const where: Prisma.VotingEventWhereInput = {
    deletedAt: null,
    ...(status ? { status } : {}),
    ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { organization: { name: { contains: q, mode: "insensitive" } } }] } : {}),
  };

  const [events, total] = await Promise.all([
    db.votingEvent.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      select: {
        id: true, title: true, slug: true, status: true, mode: true, eventCategory: true, createdAt: true,
        organization: { select: { id: true, name: true } },
        _count: { select: { candidates: true, votes: true } },
      },
    }),
    db.votingEvent.count({ where }),
  ]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (p: number) => `/admin/voting/events?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), page: String(p) })}`;

  return (
    <div className="space-y-6">
      <AdminPageHeader title="Voting events" description={`${total} events across all organizations.`} />

      <form className="flex flex-wrap gap-2" action="/admin/voting/events">
        <input name="q" defaultValue={q} placeholder="Search title or organization" className="h-9 rounded-lg border bg-transparent px-3 text-sm sm:max-w-xs" />
        <select name="status" defaultValue={status ?? ""} className="h-9 rounded-lg border bg-transparent px-2 text-sm">
          <option value="">All statuses</option>
          {statuses.map((s) => <option key={s} value={s}>{s.toLowerCase()}</option>)}
        </select>
        <Button type="submit" variant="secondary" size="sm">Filter</Button>
      </form>

      {events.length === 0 ? (
        <EmptyState>No voting events found.</EmptyState>
      ) : (
        <TableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Event</TableHead><TableHead>Organizer</TableHead><TableHead>Mode</TableHead>
                <TableHead>Candidates</TableHead><TableHead>Votes</TableHead><TableHead>Created</TableHead>
                <TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {events.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="font-medium">{e.title}<div className="font-mono text-xs text-muted-foreground">/vote/{e.slug}</div></TableCell>
                  <TableCell><Link href={`/admin/organizations`} className="hover:underline">{e.organization.name}</Link></TableCell>
                  <TableCell className="capitalize">{e.mode.toLowerCase()}</TableCell>
                  <TableCell>{e._count.candidates}</TableCell>
                  <TableCell>{e._count.votes}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(e.createdAt)}</TableCell>
                  <TableCell><AdminStatusBadge status={e.status} /></TableCell>
                  <TableCell className="text-right">
                    {e.status !== "SUSPENDED" && e.status !== "ARCHIVED" && e.status !== "DRAFT" && (
                      <SuspendEventButton eventId={e.id} suspended={false} />
                    )}
                    {e.status === "SUSPENDED" && <SuspendEventButton eventId={e.id} suspended />}
                  </TableCell>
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
            {page > 1 && <Button variant="outline" size="sm" render={<Link href={href(page - 1)} />}>Previous</Button>}
            {page < pages && <Button variant="outline" size="sm" render={<Link href={href(page + 1)} />}>Next</Button>}
          </div>
        </div>
      )}
    </div>
  );
}
