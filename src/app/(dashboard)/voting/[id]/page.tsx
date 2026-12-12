import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { roleHasPermission } from "@/lib/permissions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatMoney, lastNDays } from "@/lib/utilities/format";
import { getEventResults } from "@/lib/services/voting-votes";
import { eventAcceptsVotes, resultsArePublic } from "@/lib/services/voting";
import { EventStatusActions } from "@/components/voting/event-status-actions";
import { CandidatesManager } from "@/components/voting/candidates-manager";
import { InviteManager } from "@/components/voting/invite-manager";
import { DeckCard, DeckHero, HeroStat, QuickAction } from "@/components/dashboard/deck";

export const metadata = { title: "Voting event" };

type Params = { id: string };
type Search = { tab?: string };

const TABS = ["overview", "candidates", "voters", "results", "payments"] as const;

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  PUBLISHED: "default",
  DRAFT: "secondary",
  PAUSED: "outline",
  CLOSED: "secondary",
  SUSPENDED: "destructive",
  ARCHIVED: "outline",
};

const PAYMENT_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  SUCCEEDED: "default",
  FAILED: "destructive",
  EXPIRED: "destructive",
};

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default async function VotingEventPage({ params, searchParams }: { params: Promise<Params>; searchParams: Promise<Search> }) {
  const { id } = await params;
  const sp = await searchParams;
  const tab = TABS.includes(sp.tab as (typeof TABS)[number]) ? (sp.tab as (typeof TABS)[number]) : "overview";
  const { organizationId, organization, role } = await requireTenant("voting:read");
  const canWrite = roleHasPermission(role, "voting:write");
  const canFinance = roleHasPermission(role, "voting:finance");

  const event = await db.votingEvent.findFirst({
    where: { id, organizationId, deletedAt: null },
    include: {
      categories: { orderBy: { sortOrder: "asc" } },
      candidates: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], include: { category: { select: { id: true, name: true } } } },
      invitations: { orderBy: { createdAt: "desc" }, take: 100, select: { id: true, email: true, status: true, createdAt: true } },
      votes: { select: { id: true, source: true, quantity: true, createdAt: true } },
      payments: { orderBy: { createdAt: "desc" }, take: 50 },
      _count: { select: { voters: true } },
    },
  });
  if (!event) notFound();

  const now = new Date();
  const accepting = eventAcceptsVotes(event, now);
  const resultsVisible = canWrite || canFinance || resultsArePublic(event, now);
  const results = tab === "results" && resultsVisible ? await getEventResults(event.id) : [];
  const totalVotes = event.votes.reduce((s, v) => s + v.quantity, 0);
  const freeVotes = event.votes.filter((v) => v.source === "FREE").reduce((s, v) => s + v.quantity, 0);
  const paidVotes = totalVotes - freeVotes;
  const revenue = event.payments.filter((p) => p.status === "SUCCEEDED").reduce((s, p) => s + Number(p.amount), 0);
  const commission = event.payments.filter((p) => p.status === "SUCCEEDED").reduce((s, p) => s + Number(p.commissionAmount), 0);
  const publicUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/vote/${event.slug}`;
  const isEditable = event.status === "DRAFT" || event.status === "PAUSED";

  // Sparkline: votes cast per day over the last 14 days.
  const days14 = lastNDays(14);
  const votesByDay = new Map<string, number>();
  for (const v of event.votes) {
    const k = dayKey(v.createdAt);
    votesByDay.set(k, (votesByDay.get(k) ?? 0) + v.quantity);
  }
  const voteSpark = days14.map((d) => votesByDay.get(dayKey(d)) ?? 0);

  const tabHref = (t: string) => `/voting/${event.id}?tab=${t}`;

  return (
    <div className="space-y-6">
      {/* ── Command deck hero ─────────────────────────────── */}
      <DeckHero
        eyebrow="Voting command deck"
        title={
          <span className="inline-flex flex-wrap items-center gap-2.5">
            {event.title}
            <Badge variant={STATUS_VARIANT[event.status] ?? "secondary"}>{event.status.toLowerCase()}</Badge>
            <Badge variant="outline" className="border-white/25 bg-white/10 text-slate-200 hover:bg-white/10">{event.mode.toLowerCase()}</Badge>
          </span>
        }
        subtitle={
          <>
            <span className="font-mono text-xs">{publicUrl}</span>
            {event.description && <p className="mt-1 max-w-2xl text-slate-400">{event.description}</p>}
          </>
        }
        actions={
          <>
            {canWrite && isEditable && (
              <Button size="sm" variant="outline" className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white" render={<Link href={`/voting/${event.id}/edit`} />}>
                Edit event
              </Button>
            )}
            <EventStatusActions eventId={event.id} status={event.status} canWrite={canWrite} publicUrl={publicUrl} />
          </>
        }
        stats={
          <>
            <HeroStat
              label="Total votes"
              value={totalVotes.toLocaleString()}
              hint={`${freeVotes.toLocaleString()} free · ${paidVotes.toLocaleString()} paid`}
              spark={voteSpark}
            />
            <HeroStat
              label="Voters"
              value={event._count.voters.toLocaleString()}
              hint={`${event.candidates.length} candidate${event.candidates.length === 1 ? "" : "s"}`}
            />
            <HeroStat
              label="Revenue (gross)"
              value={formatMoney(revenue, event.currency, organization.locale)}
              hint={`${event.payments.filter((p) => p.status === "SUCCEEDED").length} settled payment${event.payments.filter((p) => p.status === "SUCCEEDED").length === 1 ? "" : "s"}`}
            />
            <HeroStat
              label="Commission"
              value={formatMoney(commission, event.currency, organization.locale)}
              hint={event.mode === "PAID" ? `${formatMoney(event.pricePerVote ?? 0, event.currency)} per vote` : "Free event"}
            />
          </>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          <QuickAction href="/voting">All events</QuickAction>
          {canFinance && <QuickAction href="/voting/finance">Finance</QuickAction>}
          {canWrite && isEditable && <QuickAction href={`/voting/${event.id}/edit`}>Edit event</QuickAction>}
          {canWrite && <QuickAction href="/voting/new">New event</QuickAction>}
        </div>
      </DeckHero>

      {accepting && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-400">
          <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-emerald-500" />
          Voting is open{event.votingClosesAt ? ` until ${formatDate(event.votingClosesAt, organization.timezone)}` : ""}.
        </div>
      )}

      <nav className="flex flex-wrap gap-1 border-b">
        {TABS.map((t) => (
          <Link key={t} href={tabHref(t)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm capitalize transition-colors ${tab === t ? "border-brand font-medium" : "border-transparent text-muted-foreground hover:border-brand/50 hover:text-foreground"}`}>
            {t}
          </Link>
        ))}
      </nav>

      {tab === "overview" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <DeckCard index="01 / Configuration" title="Event settings" subtitle="How this vote runs">
            <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Category</dt>
                <dd className="mt-1 font-medium">{event.eventCategory.toLowerCase()}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Access</dt>
                <dd className="mt-1 font-medium">{event.access === "PUBLIC" ? "Public" : "Invite only"}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Results</dt>
                <dd className="mt-1 font-medium">{event.resultsVisibility.toLowerCase().replace("_", " ")}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Secret ballot</dt>
                <dd className="mt-1 font-medium">{event.isSecretBallot ? "Yes" : "No"}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Mode</dt>
                <dd className="mt-1 font-medium">
                  {event.mode === "PAID"
                    ? `Paid — ${formatMoney(event.pricePerVote ?? 0, event.currency)} per vote (min ${event.minVotes}${event.maxVotes ? `, max ${event.maxVotes}` : ""})`
                    : "Free"}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Votes per voter</dt>
                <dd className="mt-1 font-medium">{event.maxVotesPerVoter}</dd>
              </div>
            </dl>
          </DeckCard>

          <DeckCard index="02 / Timeline" title="Schedule & rules" subtitle="Voting window and public link">
            <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Opens</dt>
                <dd className="mt-1 font-medium">{event.votingOpensAt ? formatDate(event.votingOpensAt, organization.timezone) : "Immediately"}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Closes</dt>
                <dd className="mt-1 font-medium">{event.votingClosesAt ? formatDate(event.votingClosesAt, organization.timezone) : "No deadline"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Public link</dt>
                <dd className="mt-1 font-mono text-xs">{publicUrl}</dd>
              </div>
              {event.rules && (
                <div className="sm:col-span-2">
                  <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Rules</dt>
                  <dd className="mt-1 whitespace-pre-wrap text-muted-foreground">{event.rules}</dd>
                </div>
              )}
            </dl>
          </DeckCard>
        </div>
      )}

      {tab === "candidates" && (
        <DeckCard
          index="01 / Candidates"
          title="Candidates & categories"
          subtitle={`${event.candidates.length} candidate${event.candidates.length === 1 ? "" : "s"} · ${event.categories.length} categor${event.categories.length === 1 ? "y" : "ies"}`}
        >
          {canWrite ? (
            <CandidatesManager
              eventId={event.id}
              categories={event.categories.map((c) => ({ id: c.id, name: c.name, description: c.description }))}
              candidates={event.candidates.map((c) => ({
                id: c.id, name: c.name, tagline: c.tagline, photoUrl: c.photoUrl, bio: c.bio,
                isActive: c.isActive, categoryId: c.categoryId, category: c.category,
              }))}
              canWrite={canWrite}
            />
          ) : (
            <p className="py-4 text-sm text-muted-foreground">You need the voting:write permission to manage candidates.</p>
          )}
        </DeckCard>
      )}

      {tab === "voters" && (
        <DeckCard
          index="01 / Voters"
          title="Invitations"
          subtitle={`${event.invitations.length} recent · ${event._count.voters} registered`}
        >
          <InviteManager
            eventId={event.id}
            invitations={event.invitations.map((i) => ({ ...i, createdAt: i.createdAt.toISOString() }))}
            canWrite={canWrite}
            timezone={organization.timezone}
          />
          {event.access === "INVITE_ONLY" && (
            <p className="mt-4 text-xs text-muted-foreground">This is a private event — only invited voters can participate.</p>
          )}
        </DeckCard>
      )}

      {tab === "results" && (
        <DeckCard
          index="01 / Results"
          title="Results"
          subtitle={`${totalVotes.toLocaleString()} votes counted`}
          action={
            canWrite && resultsVisible ? (
              <div className="flex gap-2">
                <Button variant="outline" size="sm" render={<a href={`/api/voting/results/${event.id}?format=csv`} />}>Export CSV</Button>
                <Button variant="outline" size="sm" render={<a href={`/api/voting/results/${event.id}?format=pdf`} />}>Export PDF</Button>
              </div>
            ) : undefined
          }
          bodyClassName="p-0"
        >
          {!resultsVisible ? (
            <p className="p-10 text-center text-sm text-muted-foreground">
              Results are {event.resultsVisibility === "HIDDEN" ? "hidden for this event" : "visible after voting closes"}.
            </p>
          ) : results.length === 0 ? (
            <p className="p-10 text-center text-sm text-muted-foreground">No votes recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Candidate</TableHead><TableHead>Category</TableHead>
                    <TableHead className="text-right">Free votes</TableHead><TableHead className="text-right">Paid votes</TableHead>
                    <TableHead className="text-right">Total</TableHead><TableHead className="text-right">%</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.map((r) => {
                    const pct = totalVotes > 0 ? Math.round((r.totalVotes / totalVotes) * 1000) / 10 : 0;
                    return (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium">{r.name}{!r.isActive && <span className="ml-2 text-xs text-muted-foreground">(inactive)</span>}</TableCell>
                        <TableCell className="text-muted-foreground">{r.category?.name ?? "—"}</TableCell>
                        <TableCell className="text-right">{r.freeVotes}</TableCell>
                        <TableCell className="text-right">{r.paidVotes}</TableCell>
                        <TableCell className="text-right font-semibold">{r.totalVotes}</TableCell>
                        <TableCell className="text-right">{pct}%</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </DeckCard>
      )}

      {tab === "payments" && (
        <DeckCard
          index="01 / Payments"
          title="Payments"
          subtitle={`${event.payments.length} recent transactions`}
          action={
            canFinance ? (
              <Button variant="outline" size="sm" render={<Link href="/voting/finance" />}>Wallet &amp; payouts</Button>
            ) : undefined
          }
          bodyClassName="p-0"
        >
          {!canFinance ? (
            <p className="p-10 text-center text-sm text-muted-foreground">You need the voting:finance permission to view payments.</p>
          ) : event.payments.length === 0 ? (
            <p className="p-10 text-center text-sm text-muted-foreground">No payments yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reference</TableHead><TableHead>Amount</TableHead><TableHead>Votes</TableHead>
                    <TableHead>Commission</TableHead><TableHead>Organizer</TableHead><TableHead>Status</TableHead><TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {event.payments.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-mono text-xs">{p.reference}</TableCell>
                      <TableCell>{formatMoney(p.amount, p.currency, organization.locale)}</TableCell>
                      <TableCell>{p.votesQuantity}</TableCell>
                      <TableCell>{formatMoney(p.commissionAmount, p.currency, organization.locale)}</TableCell>
                      <TableCell>{formatMoney(p.organizerAmount, p.currency, organization.locale)}</TableCell>
                      <TableCell><Badge variant={PAYMENT_VARIANT[p.status] ?? "secondary"}>{p.status.toLowerCase()}</Badge></TableCell>
                      <TableCell className="text-muted-foreground">{formatDate(p.createdAt, organization.timezone)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </DeckCard>
      )}
    </div>
  );
}
