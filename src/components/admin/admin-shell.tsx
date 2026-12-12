"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft, Building2, Layers, LayoutDashboard, Menu, Receipt, ScrollText, ShieldCheck, Vote,
  type LucideIcon,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const LINKS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/organizations", label: "Organizations", icon: Building2 },
  { href: "/admin/plans", label: "Plans", icon: Layers },
  { href: "/admin/invoices", label: "Invoices", icon: Receipt },
  { href: "/admin/voting", label: "Voting", icon: Vote },
  { href: "/admin/audit", label: "Audit log", icon: ScrollText },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
      {LINKS.map(({ href, label, icon: Icon }) => {
        const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={cn(
              "group relative flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-all md:h-9",
              "before:absolute before:left-0 before:top-1/2 before:h-5 before:w-[3px] before:-translate-y-1/2 before:rounded-r-full before:bg-brand before:opacity-0 before:transition-opacity before:duration-200 before:content-[''] hover:before:opacity-100",
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
            )}
          >
            <Icon className={cn("size-4 transition-transform duration-200 group-hover:translate-x-0.5", active && "text-brand")} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarFooter({ email, onNavigate }: { email: string; onNavigate?: () => void }) {
  return (
    <div className="space-y-1 border-t p-3">
      <Link
        href="/dashboard"
        onClick={onNavigate}
        className="group relative flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium text-muted-foreground transition-all hover:bg-sidebar-accent/60 hover:text-foreground md:h-9 before:absolute before:left-0 before:top-1/2 before:h-5 before:w-[3px] before:-translate-y-1/2 before:rounded-r-full before:bg-brand before:opacity-0 before:transition-opacity before:duration-200 before:content-[''] hover:before:opacity-100"
      >
        <ArrowLeft className="size-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
        Back to app
      </Link>
      <p className="truncate px-3 pt-1 text-xs text-muted-foreground">{email}</p>
    </div>
  );
}

function Brand() {
  return (
    <div className="flex h-14 items-center gap-2.5 border-b px-5">
      <span className="grid size-8 place-items-center rounded-lg bg-primary/10">
        <ShieldCheck className="size-4.5 text-primary" />
      </span>
      <div className="leading-tight">
        <p className="text-sm font-semibold">Manejam Admin</p>
        <p className="text-[11px] text-muted-foreground">Platform console</p>
      </div>
    </div>
  );
}

export function AdminShell({ email, children }: { email: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r bg-sidebar md:flex">
        <Brand />
        <NavLinks />
        <SidebarFooter email={email} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-3 border-b px-4 md:hidden">
          <Sheet>
            <SheetTrigger
              aria-label="Open navigation"
              className="grid size-10 place-items-center rounded-md transition-transform duration-300 hover:rotate-90 hover:bg-muted"
            >
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent side="left" className="flex w-72 flex-col p-0">
              <SheetTitle className="sr-only">Admin navigation</SheetTitle>
              <Brand />
              <NavLinks />
              <SidebarFooter email={email} />
            </SheetContent>
          </Sheet>
          <span className="text-sm font-semibold">Manejam Admin</span>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
