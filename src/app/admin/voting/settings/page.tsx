import { requirePlatformAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { AdminPageHeader, CardSection } from "@/components/admin/ui";
import { VotingSettingsForm } from "@/components/admin/voting-settings-form";
import { getVotingSettings } from "@/lib/services/voting";
import { PlanVotingLimits } from "@/components/admin/plan-voting-limits";

export const metadata = { title: "Voting settings" };

export default async function AdminVotingSettings() {
  await requirePlatformAdmin();
  const settings = await getVotingSettings();

  return (
    <div className="space-y-6">
      <AdminPageHeader title="Voting settings" description="Platform-wide voting configuration. Applies to new events and payments; historical transactions keep their snapshots." />
      <CardSection title="Platform configuration">
        <VotingSettingsForm initial={settings as unknown as Record<string, unknown>} />
      </CardSection>

      <CardSection title="Per-plan voting limits" description="Empty fields fall back to the platform defaults above. Saved into each plan's features.">
        <PlansList />
      </CardSection>
    </div>
  );
}

async function PlansList() {
  const plans = await db.subscriptionPlan.findMany({ orderBy: { sortOrder: "asc" } });
  return (
    <div className="space-y-3">
      {plans.map((p) => {
        const f = (p.features as { voting?: { maxActiveEvents?: number | null; maxCandidatesPerEvent?: number | null; allowPaidVoting?: boolean } } | null)?.voting ?? null;
        return (
          <PlanVotingLimits
            key={p.id}
            plan={{
              id: p.id, code: p.code, name: p.name,
              voting: f ? { maxActiveEvents: f.maxActiveEvents ?? null, maxCandidatesPerEvent: f.maxCandidatesPerEvent ?? null, allowPaidVoting: f.allowPaidVoting ?? true } : null,
            }}
          />
        );
      })}
    </div>
  );
}
