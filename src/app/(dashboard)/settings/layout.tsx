import Link from "next/link";
import { requireTenant } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/permissions";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { role } = await requireTenant();
  const tabs = [
    { href: "/settings", label: "General", show: roleHasPermission(role, "org:manage") },
    { href: "/settings/team", label: "Team", show: roleHasPermission(role, "members:manage") },
    { href: "/settings/billing", label: "Billing", show: roleHasPermission(role, "billing:manage") },
  ].filter((t) => t.show);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold tracking-tight text-primary">Settings</h1>
      <nav className="flex gap-1 border-b text-sm">
        {tabs.map((t) => (
          <Link key={t.href} href={t.href} className="-mb-px border-b-2 border-transparent px-3 py-2 text-muted-foreground transition-colors hover:border-brand/50 hover:text-foreground">
            {t.label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
