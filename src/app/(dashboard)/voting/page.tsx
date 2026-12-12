import Link from "next/link";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { roleHasPermission } from "@/lib/permissions";
import { VotingEventStatus } from "@/generated/prisma/enums";
import { Prisma } from "@/generated/prisma/client";
import { daysFromNow, formatDate, formatMoney, lastNDays, startOfCurrentMonth } from "@/lib/utilities/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { VotingGuide } from "@/components/voting/voting-guide";
import { VotingScene } from "@/components/three-scenes";
import { DeckCard, DeckHero, HeroStat, MiniStat, QuickAction } from "@/components/dashboard/deck";
import { EventBars, StatusDonut, VotesTrendChart } from "@/components/dashboard/voting-charts";

export const metadata = { title: "Voting" };
const PAGE_SIZE = 25;

type Search = { q?: string; status?: string; page?: string };

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  DRAFT: "secondary",
  PUBLISHED: "default",
  PAUSED: "outline",
  CLOSED: "secondary",
  SUSPENDED: "destructive",
  ARCHIVED: "outline",
};

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default async function VotingPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { organizationId, organization, role } = await requireTenant("voting:read");
  const sp = await searchParams;
  const canWrite = roleHasPermission(role, "voting:write");
  const canFinance = roleHasPermission(role, "voting:finance");
  const q = sp.q?.trim().slice(0, 100) ?? "";
  const page = Math.max(1, Number(sp.page) || 1);
  const status = (Object.values(VotingEventStatus) as string[]).includes(sp.status ?? "") ? (sp.status as VotingEventStatus) : undefined;

  const where: Prisma.VotingEventWhereInput = {
    organizationId,
    deletedAt: null,
    ...(status ? { status } : {}),
    ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { slug: { contains: q, mode: "insensitive" } }] } : {}),
  };

  const days14 = lastNDays(14);
  const monthStart = startOfCurrentMonth();

  const [events, total, voteCounts, analytics] = await Promise.all([
    db.votingEvent.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      select: {
        id: true, slug: true, title: true, status: true, mode: true, eventCategory: true,
        votingClosesAt: true, createdAt: true, currency: true, pricePerVote: true,
        _count: { select: { candidates: true, votes: true } },
      },
    }),
    db.votingEvent.count({ where }),
    db.vote.groupBy({ by: ["eventId"], where: { organizationId, quantity: { gt: 0 } }, _sum: { quantity: true } }),
    Promise.all([
      db.votingEvent.groupBy({ by: ["status"], where: { organizationId, deletedAt: null }, _count: true }),
      db.vote.aggregate({ where: { organizationId, quantity: { gt: 0 } }, _sum: { quantity: true }, _count: true }),
      db.vote.findMany({
        where: { organizationId, quantity: { gt: 0 }, createdAt: { gte: days14[0] } },
        select: { quantity: true, createdAt: true },
      }),
      db.votingPayment.aggregate({
        where: { organizationId, status: "SUCCEEDED" },
        _sum: { organizerAmount: true, amount: true }, _count: true,
      }),
      db.votingPayment.aggregate({
        where: { organizationId, status: "SUCCEEDED", paidAt: { gte: monthStart } },
        _sum: { organizerAmount: true },
      }),
      db.organizerWallet.findUnique({ where: { organizationId } }),
      db.payoutRequest.count({ where: { organizationId, status: "PENDING" } }),
      db.voter.count({ where: { organizationId } }),
      db.votingEvent.findMany({
        where: {
          organizationId, deletedAt: null, status: "PUBLISHED",
          votingClosesAt: { gte: daysFromNow(0), lte: daysFromNow(7) },
        },
        orderBy: { votingClosesAt: "asc" },
        take: 3,
        select: { id: true, title: true, votingClosesAt: true },
      }),
    ]),
  ]);

  const [statusCounts, voteAgg, recentVotes, revenueAgg, revenueMonthAgg, wallet, pendingPayouts, voterCount, closingSoon] = analytics;
  const votesByEvent = new Map(voteCounts.map((v) => [v.eventId, v._sum.quantity ?? 0]));

  const totalVotes = voteAgg._sum.quantity ?? 0;
  const voteSpark: number[] = [];
  const trendMap = new Map<string, number>();
  for (const v of recentVotes) {
    const k = dayKey(v.createdAt);
    trendMap.set(k, (trendMap.get(k) ?? 0) + v.quantity);
  }
  const votesTrend = days14.map((d) => {
    const k = dayKey(d);
    const n = trendMap.get(k) ?? 0;
    voteSpark.push(n);
    return { label: `${d.getDate()}/${d.getMonth() + 1}`, votes: n };
  });

  const revenue = Number(revenueAgg._sum.organizerAmount ?? 0);
  const revenueMonth = Number(revenueMonthAgg._sum.organizerAmount ?? 0);

  const statusData = statusCounts
    .map((s) => ({ status: s.status, count: s._count }))
    .filter((s) => s.count > 0);
  const liveCount = statusCounts.find((s) => s.status === "PUBLISHED")?._count ?? 0;

  const topEvents = [...votesByEvent.entries()]
    .flatMap(([eventId, votes]) => {
      const ev = events.find((e) => e.id === eventId);
      return ev ? [{ eventId, votes, title: ev.title }] : [];
    })
    .sort((a, b) => b.votes - a.votes)
    .slice(0, 5);
  // Fall back to events on this page if none of the top voters are listed.
  const leaderboard = topEvents.length > 0
    ? topEvents
    : events.map((e) => ({ eventId: e.id, votes: votesByEvent.get(e.id) ?? 0, title: e.title }))
        .sort((a, b) => b.votes - a.votes)
        .slice(0, 5);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (p: number) => `/voting?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), page: String(p) })}`;
  const select = "h-9 rounded-lg border bg-transparent px-3 text-sm";

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="Voting command deck"
        title={
          <>
            Voting &amp; elections
            <span className="ml-2 align-middle text-lg font-normal text-slate-400">· {organization.name}</span>
          </>
        }
        subtitle="Create polls and elections, monitor live results and track paid-vote revenue."
        actions={
          <>
            {canFinance && (
              <Button size="sm" variant="secondary" className="gap-1.5" render={<Link href="/voting/finance" />}>
                Wallet &amp; payouts
              </Button>
            )}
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
              label="Total votes cast"
              value={totalVotes.toLocaleString()}
              hint={`${voteAgg._count.toLocaleString()} ballots`}
              spark={voteSpark}
            />
            <HeroStat
              label="Live events"
              value={liveCount.toLocaleString()}
              hint={`${total.toLocaleString()} events overall`}
            />
            <HeroStat
              label="Revenue this month"
              value={formatMoney(String(revenueMonth), organization.currency)}
              hint={`Lifetime ${formatMoney(String(revenue), organization.currency)} earned`}
            />
            <HeroStat
              label="Wallet balance"
              value={wallet ? formatMoney(String(wallet.availableBalance), wallet.currency) : "—"}
              hint={
                pendingPayouts > 0
                  ? `${pendingPayouts} payout${pendingPayouts === 1 ? "" : "s"} pending`
                  : `${voterCount.toLocaleString()} registered voters`
              }
            />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          <QuickAction href="/voting">All events</QuickAction>
          {canWrite && <QuickAction href="/voting/new">New event</QuickAction>}
          {canFinance && <QuickAction href="/voting/finance">Finance</QuickAction>}
          {closingSoon.length > 0 && (
            <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-xs font-medium text-amber-300">
              ⏱ {closingSoon.length} event{closingSoon.length === 1 ? "" : "s"} closing this week
            </span>
          )}
        </div>
      </DeckHero>

      <VotingScene className="h-28 w-full overflow-hidden rounded-2xl border bg-gradient-to-r from-accent/60 via-transparent to-transparent sm:h-32" />

      {canWrite && <VotingGuide />}

      {/* ── Bento analytics ───────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-3">
        <DeckCard
          index="01 / Momentum"
          title="Votes over time"
          subtitle="Last 14 days"
          className="lg:col-span-2"
        >
          <VotesTrendChart data={votesTrend} />
          <div className="mt-3 grid grid-cols-3 gap-2">
            <MiniStat label="Last 14 days" value={votesTrend.reduce((n, d) => n + d.votes, 0).toLocaleString()} />
            <MiniStat label="Avg / day" value={(votesTrend.length ? Math.round(votesTrend.reduce((n, d) => n + d.votes, 0) / votesTrend.length) : 0).toLocaleString()} />
            <MiniStat label="Registered voters" value={voterCount.toLocaleString()} />
          </div>
        </DeckCard>

        <DeckCard index="02 / Pipeline" title="Events by status" subtitle="All-time distribution">
          {statusData.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No events yet.</p>
          ) : (
            <StatusDonut data={statusData} />
          )}
        </DeckCard>

        <DeckCard index="03 / Leaderboard" title="Top events" subtitle="By votes cast">
          {leaderboard.every((e) => e.votes === 0) ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No votes cast yet.</p>
          ) : (
            <EventBars data={leaderboard.map((e) => ({ label: e.title.slice(0, 22), votes: e.votes }))} />
          )}
        </DeckCard>

        <DeckCard index="04 / Finance" title="Paid voting" subtitle="Organizer earnings">
          <div className="grid grid-cols-2 gap-3">
            <MiniStat label="Lifetime earned" value={formatMoney(String(revenue), organization.currency)} tone="good" />
            <MiniStat label="This month" value={formatMoney(String(revenueMonth), organization.currency)} />
            <MiniStat label="Available" value={wallet ? formatMoney(String(wallet.availableBalance), wallet.currency) : "—"} />
            <MiniStat label="Pending payouts" value={pendingPayouts.toLocaleString()} tone={pendingPayouts > 0 ? "warn" : "default"} />
          </div>
          {canFinance && (
            <Button variant="outline" size="sm" className="mt-4 w-full" render={<Link href="/voting/finance" />}>
              Wallet &amp; payouts
            </Button>
          )}
        </DeckCard>

        {closingSoon.length > 0 && (
          <DeckCard index="05 / Deadlines" title="Closing this week">
            <ul className="divide-y">
              {closingSoon.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <Link href={`/voting/${e.id}`} className="truncate font-medium hover:underline">{e.title}</Link>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {e.votingClosesAt ? formatDate(e.votingClosesAt, organization.timezone) : "—"}
                  </span>
                </li>
              ))}
            </ul>
          </DeckCard>
        )}
      </div>

      {/* ── Events table ──────────────────────────────────── */}
      <DeckCard
        index="06 / Registry"
        title="Voting events"
        subtitle={`${total} event${total === 1 ? "" : "s"}`}
        action={
          canWrite ? (
            <Button size="sm" render={<Link href="/voting/new" />}>+ New event</Button>
          ) : undefined
        }
        bodyClassName="p-0"
      >
        <form className="flex flex-wrap gap-2 border-b p-4" action="/voting">
          <Input name="q" defaultValue={q} placeholder="Search events" className="sm:max-w-xs" />
          <select name="status" defaultValue={status ?? ""} className={select}>
            <option value="">All statuses</option>
            {Object.values(VotingEventStatus).map((s) => <option key={s} value={s}>{s.toLowerCase()}</option>)}
          </select>
          <Button type="submit" variant="secondary">Filter</Button>
        </form>

        {events.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">
            {q || status ? "No events match your filters." : "No voting events yet. Create your first election or poll."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Event</TableHead><TableHead>Type</TableHead><TableHead>Mode</TableHead>
                  <TableHead>Candidates</TableHead><TableHead>Votes</TableHead><TableHead>Closes</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {events.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="font-medium">
                      <Link href={`/voting/${e.id}`} className="hover:underline">{e.title}</Link>
                      <div className="font-mono text-xs text-muted-foreground">/vote/{e.slug}</div>
                    </TableCell>
                    <TableCell className="text-sm">{e.eventCategory.toLowerCase()}</TableCell>
                    <TableCell className="text-sm">{e.mode === "PAID" ? `Paid${e.pricePerVote ? ` · ${formatMoney(e.pricePerVote, e.currency)}` : ""}` : "Free"}</TableCell>
                    <TableCell>{e._count.candidates}</TableCell>
                    <TableCell>{votesByEvent.get(e.id) ?? 0}</TableCell>
                    <TableCell className="text-sm">{e.votingClosesAt ? formatDate(e.votingClosesAt, organization.timezone) : "—"}</TableCell>
                    <TableCell><Badge variant={STATUS_VARIANT[e.status] ?? "secondary"}>{e.status.toLowerCase()}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {pages > 1 && (
          <div className="flex items-center justify-between border-t px-5 py-3 text-sm">
            <span className="text-muted-foreground">Page {page} of {pages}</span>
            <div className="flex gap-2">
              {page > 1 && <Button variant="outline" size="sm" render={<Link href={href(page - 1)} />}>Previous</Button>}
              {page < pages && <Button variant="outline" size="sm" render={<Link href={href(page + 1)} />}>Next</Button>}
            </div>
          </div>
        )}
      </DeckCard>
    </div>
  );
}
