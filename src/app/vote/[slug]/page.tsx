import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Logo } from "@/components/layout/logo";
import { Badge } from "@/components/ui/badge";
import { VotePanel } from "@/components/voting/vote-panel";
import { CandidateCard } from "@/components/voting/candidate-card";
import { CountdownTimer } from "@/components/voting/countdown-timer";
import { ShareButtons } from "@/components/voting/share-buttons";
import { VotingScene } from "@/components/three-scenes";
import { getEventResults } from "@/lib/services/voting-votes";
import { eventAcceptsVotes, resultsArePublic } from "@/lib/services/voting";
import { listProviders } from "@/lib/payments";
import { formatMoney } from "@/lib/utilities/format";

export const metadata = { title: "Vote" };

type Params = { slug: string };
type Search = { invite?: string; payment?: string; failed?: string };

export default async function PublicVotePage({ params, searchParams }: { params: Promise<Params>; searchParams: Promise<Search> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const now = new Date();

  const event = await db.votingEvent.findUnique({
    where: { slug },
    include: {
      organization: { select: { name: true, logoUrl: true, status: true } },
      categories: { orderBy: { sortOrder: "asc" }, select: { id: true, name: true } },
      candidates: {
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: { id: true, name: true, tagline: true, photoUrl: true, bio: true, categoryId: true, category: { select: { id: true, name: true } } },
      },
      voters: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { id: true, email: true, phone: true, createdAt: true },
      },
    },
  });
  if (!event || event.deletedAt || event.status === "SUSPENDED" || event.status === "DRAFT" || event.status === "ARCHIVED") notFound();
  if (event.organization.status === "SUSPENDED") notFound();

  const accepting = eventAcceptsVotes(event, now);
  const showResults = resultsArePublic(event, now);
  const verification = (event.verification ?? {}) as { requireEmail?: boolean; requirePhone?: boolean };
  const results = showResults ? await getEventResults(event.id) : [];
  const totalVotes = results.reduce((s, r) => s + r.totalVotes, 0);
  const isPaid = event.mode === "PAID";

  // Returning from a hosted checkout (?payment=<reference>): resume status polling.
  const paymentRef = typeof sp.payment === "string" && sp.payment.length <= 40 ? sp.payment : null;
  const priorPayment = paymentRef
    ? await db.votingPayment.findFirst({ where: { reference: paymentRef, eventId: event.id }, select: { id: true, status: true } })
    : null;
  const resumable = priorPayment && ["PENDING", "EXPIRED", "SUCCEEDED"].includes(priorPayment.status) ? priorPayment.id : null;
  const paymentFailed = sp.failed === "1" || priorPayment?.status === "FAILED";

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-14 max-w-3xl items-center px-4">
          <Logo />
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        {event.coverImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={event.coverImageUrl} alt="" className="h-48 w-full rounded-2xl object-cover sm:h-64" />
        ) : (
          <VotingScene className="h-44 w-full overflow-hidden rounded-2xl border bg-gradient-to-b from-accent/50 to-transparent sm:h-56" />
        )}

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{event.eventCategory.toLowerCase()}</Badge>
            <Badge variant={accepting ? "default" : "secondary"}>{accepting ? "Voting open" : event.status === "PAUSED" ? "Paused" : "Closed"}</Badge>
            {isPaid && <Badge variant="secondary">Paid voting</Badge>}
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{event.title}</h1>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {event.organization.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={event.organization.logoUrl} alt="" className="size-6 rounded-full object-cover" />
            )}
            Organized by <strong className="text-foreground">{event.organization.name}</strong>
          </div>
          {event.description && <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{event.description}</p>}
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            {event.votingOpensAt && <span>Opens {event.votingOpensAt.toLocaleString()}</span>}
            {event.votingClosesAt && <span>Closes {event.votingClosesAt.toLocaleString()}</span>}
            {isPaid && event.pricePerVote && <span>{formatMoney(event.pricePerVote, event.currency)} per vote</span>}
          </div>
          {event.votingClosesAt && accepting && <CountdownTimer closesAt={event.votingClosesAt.toISOString()} />}
        </div>

        {event.candidates.length === 0 ? (
          <p className="rounded-2xl border border-dashed bg-card p-10 text-center text-sm text-muted-foreground">Candidates have not been announced yet.</p>
        ) : (
          <>
            <VotePanel
              eventSlug={event.slug}
              mode={event.mode}
              pricePerVote={event.pricePerVote ? Number(event.pricePerVote) : null}
              currency={event.currency}
              minVotes={event.minVotes}
              maxVotes={event.maxVotes}
              maxVotesPerVoter={event.maxVotesPerVoter}
              requireEmail={Boolean(verification.requireEmail)}
              requirePhone={Boolean(verification.requirePhone)}
              access={event.access}
              inviteToken={sp.invite ?? null}
              accepting={accepting}
              closesAt={event.votingClosesAt?.toISOString() ?? null}
              candidates={event.candidates.map((c) => ({
                id: c.id, name: c.name, tagline: c.tagline, photoUrl: c.photoUrl, bio: c.bio,
                categoryId: c.categoryId, categoryName: c.category?.name ?? null,
              }))}
              categories={event.categories}
              providers={listProviders()}
              resumePaymentId={resumable}
              paymentFailed={paymentFailed}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              {event.candidates.map((c) => (
                <CandidateCard
                  key={c.id}
                  name={c.name}
                  tagline={c.tagline}
                  photoUrl={c.photoUrl}
                  bio={c.bio}
                />
              ))}
            </div>
          </>
        )}

        {showResults && results.length > 0 && (
          <section className="space-y-3 rounded-2xl border bg-card p-5">
            <h2 className="font-semibold">Results</h2>
            <ul className="space-y-3">
              {results.map((r) => {
                const percentage = totalVotes ? Math.round((r.totalVotes / totalVotes) * 100) : 0;
                return (
                  <li key={r.id} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span>{r.name}{r.category?.name ? <span className="ml-2 text-xs text-muted-foreground">({r.category.name})</span> : null}</span>
                      <span className="font-semibold">{r.totalVotes} <span className="text-xs font-normal text-muted-foreground">({percentage}%)</span></span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                      <div 
                        className="h-full bg-primary transition-all duration-500 ease-out"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {event.voters.length > 0 && (
          <section className="space-y-3 rounded-2xl border bg-card p-5">
            <h2 className="font-semibold">Recent Voters</h2>
            <div className="space-y-2">
              {event.voters.map((voter) => (
                <div key={voter.id} className="flex items-center gap-3 text-sm">
                  <div className="grid size-8 place-items-center rounded-full bg-muted text-xs font-semibold">
                    {voter.email ? voter.email[0].toUpperCase() : voter.phone ? voter.phone.slice(-1) : "?"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="truncate font-medium">
                      {voter.email ? voter.email.split("@")[0] : voter.phone ? `***${voter.phone.slice(-4)}` : "Anonymous"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Voted {new Date(voter.createdAt).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {event.voters.length >= 20 && (
              <p className="text-xs text-muted-foreground text-center">Showing last 20 voters</p>
            )}
          </section>
        )}

        <ShareButtons eventTitle={event.title} eventSlug={event.slug} />

        {event.rules && (
          <section className="rounded-2xl border bg-card p-5">
            <h2 className="mb-2 font-semibold">Rules & terms</h2>
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">{event.rules}</p>
          </section>
        )}
      </main>
    </div>
  );
}
