import { db } from "@/lib/db";
import { AdminPageHeader } from "@/components/admin/ui";
import { PlanEditor } from "@/components/admin/admin-controls";

export const metadata = { title: "Plans" };

export default async function AdminPlans() {
  const plans = await db.subscriptionPlan.findMany({ orderBy: { sortOrder: "asc" } });
  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Plans"
        description="Pricing and usage limits for each subscription tier."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {plans.map((p) => (
          <PlanEditor
            key={p.id}
            plan={{
              id: p.id, code: p.code, name: p.name, currency: p.currency, isActive: p.isActive,
              priceMonthly: p.priceMonthly.toString(), priceYearly: p.priceYearly.toString(),
              maxUsers: p.maxUsers?.toString() ?? "", maxStudents: p.maxStudents?.toString() ?? "", maxProducts: p.maxProducts?.toString() ?? "",
            }}
          />
        ))}
      </div>
    </div>
  );
}
