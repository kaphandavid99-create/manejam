import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireTenant } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/permissions";
import { db } from "@/lib/db";
import { getOrgVotingLimits, getVotingSettings } from "@/lib/services/voting";
import { EventWizard } from "@/components/voting/event-wizard";
import { eventToWizardInitial } from "@/lib/voting/event-wizard-initial";
import { Button } from "@/components/ui/button";
import { DeckHero, QuickAction } from "@/components/dashboard/deck";

export const metadata = { title: "Edit voting event" };

export default async function EditVotingEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { organizationId, role, organization } = await requireTenant("voting:write");
  if (!roleHasPermission(role, "voting:write")) redirect("/voting");
  const canFinance = roleHasPermission(role, "voting:finance");

  const event = await db.votingEvent.findFirst({ where: { id, organizationId, deletedAt: null } });
  if (!event) notFound();
  if (event.status !== "DRAFT" && event.status !== "PAUSED") redirect(`/voting/${event.id}`);

  const [settings, limits] = await Promise.all([getVotingSettings(), getOrgVotingLimits(organizationId)]);

  return (
    <div className="space-y-6">
      <DeckHero
        eyebrow="Voting command deck"
        title="Edit voting event"
        subtitle={<>Updating <span className="font-medium text-white">{event.title}</span> — changes apply to the event configuration.</>}
        actions={
          <Button size="sm" variant="outline" className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white" render={<Link href={`/voting/${event.id}`} />}>
            Back to event
          </Button>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          <QuickAction href="/voting">All events</QuickAction>
          <QuickAction href={`/voting/${event.id}`}>Event overview</QuickAction>
          {canFinance && <QuickAction href="/voting/finance">Finance</QuickAction>}
        </div>
      </DeckHero>

      <EventWizard
        currency={organization.currency}
        settings={{
          minPricePerVote: settings.minPricePerVote,
          maxPricePerVote: settings.maxPricePerVote,
          supportedCurrencies: settings.supportedCurrencies,
        }}
        limits={{ allowPaidVoting: limits.allowPaidVoting }}
        eventId={event.id}
        initial={eventToWizardInitial(event)}
      />
    </div>
  );
}
