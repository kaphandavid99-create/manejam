import { redirect } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { AssistantWidget } from "@/components/assistant/assistant-widget";
import { OfflineSync } from "@/components/providers/offline-sync";
import { Topbar } from "@/components/layout/topbar";
import { getTenantContext } from "@/lib/auth/session";
import { NAV_ITEMS, visibleNavItems } from "@/lib/navigation";
import { roleHasPermission } from "@/lib/permissions";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/utilities/format";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getTenantContext();
  if (!ctx) redirect("/sign-in");
  if (!ctx.membership) redirect("/onboarding");

  const { membership, memberships } = ctx;
  const { organization, role } = membership;

  const items = visibleNavItems(
    NAV_ITEMS, organization.type, organization.activeModules, (p) => roleHasPermission(role, p),
  ).map(({ label, href, icon }) => ({ label, href, icon }));

  const where = { organizationId: organization.id, userId: ctx.user.id };
  const [recent, unread] = await Promise.all([
    db.notification.findMany({ where, orderBy: { createdAt: "desc" }, take: 10 }),
    db.notification.count({ where: { ...where, readAt: null } }),
  ]);

  return (
    <div className="flex min-h-screen">
      <Sidebar items={items} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          items={items}
          organizations={memberships.map((m) => ({ id: m.organizationId, name: m.organization.name }))}
          activeId={organization.id}
          user={{
            name: `${ctx.user.firstName ?? ""} ${ctx.user.lastName ?? ""}`.trim() || ctx.user.email,
            email: ctx.user.email,
            imageUrl: ctx.user.imageUrl,
          }}
          unread={unread}
          notifications={recent.map((n) => ({
            id: n.id, title: n.title, body: n.body ?? "", href: n.href ?? "", unread: !n.readAt,
            when: formatDate(n.createdAt, organization.timezone, organization.dateFormat),
          }))}
        />
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">{children}</main>
      </div>
      <AssistantWidget
        userName={ctx.user.firstName ?? ""}
        orgName={organization.name}
      />
      <OfflineSync />
    </div>
  );
}
