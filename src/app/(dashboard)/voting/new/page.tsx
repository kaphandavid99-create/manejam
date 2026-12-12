import Link from "next/link";
import { redirect } from "next/navigation";
import { requireTenant } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/permissions";
import { getOrgVotingLimits, getVotingSettings } from "@/lib/services/voting";
import { EventWizard } from "@/components/voting/event-wizard";
import { VotingGuide } from "@/components/voting/voting-guide";
import { Button } from "@/components/ui/button";
import { DeckHero, QuickAction } from "@/components/dashboard/deck";

export const metadata = { title: "New voting event" };

export default async function NewVotingEventPage() {
  const { organizationId, role, organization } = await requireTenant("voting:write");
  if (!roleHasPermission(role, "voting:write")) redirect("/voting");
  const canFinance = roleHasPermission(role, "voting:finance");
  const [settings, limits] = await Promise.all([getVotingSettings(), getOrgVotingLimits(organizationId)]);

  return (
    <div className="space-y-6">
      <DeckHero
        eyebrow="Voting command deck"
        title="New voting event"
        subtitle="Walk through the wizard to configure candidates, voting rules, pricing and publishing."
        actions={
          <Button size="sm" variant="outline" className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white" render={<Link href="/voting" />}>
            Back to events
          </Button>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Jump to</span>
          <QuickAction href="/voting">All events</QuickAction>
          {canFinance && <QuickAction href="/voting/finance">Finance</QuickAction>}
        </div>
      </DeckHero>

      <VotingGuide />
      <EventWizard
        currency={organization.currency}
        settings={{
          minPricePerVote: settings.minPricePerVote,
          maxPricePerVote: settings.maxPricePerVote,
          supportedCurrencies: settings.supportedCurrencies,
        }}
        limits={{ allowPaidVoting: limits.allowPaidVoting }}
      />
    </div>
  );
}
