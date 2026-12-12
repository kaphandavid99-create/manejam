import Link from "next/link";
import { requireTenant } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/permissions";
import { DATASETS } from "@/lib/services/exports";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Reports" };

export default async function ReportsPage() {
  const { organization: org, role } = await requireTenant("reports:read");
  const sets = DATASETS.filter((d) => d.scope === org.type && roleHasPermission(role, d.permission));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-primary">Reports</h1>
        <p className="text-sm text-muted-foreground">Download live data from your organization as CSV (for spreadsheets) or PDF. Exports are limited to 10,000 rows.</p>
      </div>
      {sets.length === 0 ? (
        <p className="rounded-xl border border-dashed bg-card p-10 text-center text-sm text-muted-foreground">No reports are available for your role.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sets.map((d) => (
            <div key={d.key} className="space-y-3 rounded-xl border bg-card p-4">
              <p className="font-medium">{d.label}</p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" render={<a href={`/api/org/export/${d.key}?format=csv`} download />}>CSV</Button>
                <Button size="sm" variant="outline" render={<a href={`/api/org/export/${d.key}?format=pdf`} download />}>PDF</Button>
              </div>
            </div>
          ))}
        </div>
      )}
      {org.type === "SCHOOL" && <p className="text-xs text-muted-foreground">Report cards are printed from each examination page.</p>}
      {org.type === "BUSINESS" && roleHasPermission(role, "finance:read") && (
        <p className="text-sm">Profit &amp; loss is on the <Link className="underline" href="/business/finance">Finance</Link> page.</p>
      )}
    </div>
  );
}
