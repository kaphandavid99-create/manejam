import { UserMenu, type MenuUser } from "@/components/layout/user-menu";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { MobileNav, type SidebarItem } from "@/components/layout/sidebar";
import { OrgSwitcher } from "@/components/layout/org-switcher";
import { GlobalSearch } from "@/components/layout/global-search";
import { NotificationBell, type NotificationItem } from "@/components/layout/notification-bell";

export type OrgOption = { id: string; name: string };

export function Topbar({
  items, organizations, activeId, notifications, unread, user,
}: { items: SidebarItem[]; organizations: OrgOption[]; activeId: string; notifications: NotificationItem[]; unread: number; user: MenuUser }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/90 px-3 backdrop-blur sm:px-5">
      <MobileNav items={items} />
      <OrgSwitcher organizations={organizations} activeId={activeId} />
      <div className="ml-auto flex items-center gap-3">
        <GlobalSearch />
        <NotificationBell items={notifications} unread={unread} />
        <ThemeToggle />
        <UserMenu user={user} />
      </div>
    </header>
  );
}
