"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3, BookOpen, Briefcase, CalendarCheck, ClipboardCheck, ClipboardList, CreditCard, GraduationCap, Landmark,
  LayoutDashboard, Menu, Package, Receipt, School, Settings, ShoppingCart, Truck, UserRound, Users, Vote, Wallet,
  type LucideIcon,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Logo } from "@/components/layout/logo";
import { FooterScene } from "@/components/marketing/lazy-scenes";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  LayoutDashboard, School, GraduationCap, Users, BookOpen, CalendarCheck, ClipboardCheck, ClipboardList, Wallet, Package,
  ShoppingCart, Receipt, Truck, UserRound, CreditCard, Briefcase, Landmark, BarChart3, Settings, Vote,
};

export type SidebarItem = { label: string; href: string; icon: string };

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return isDesktop;
}

function NavLinks({ items, onNavigate }: { items: SidebarItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="space-y-0.5 p-3">
      {items.map((item) => {
        const Icon = ICONS[item.icon] ?? LayoutDashboard;
        const active = item.href === "/dashboard" || item.href === "/school" ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "group relative flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-all md:h-9",
              "before:absolute before:left-0 before:top-1/2 before:h-5 before:w-[3px] before:-translate-y-1/2 before:rounded-r-full before:bg-[#52d98b] before:opacity-0 before:transition-opacity before:duration-200 before:content-[''] hover:before:opacity-100",
              active ? "bg-white/10 text-white" : "text-white/65 hover:bg-white/5 hover:text-white",
            )}
          >
            <Icon className={cn("size-4 transition-transform duration-200 group-hover:translate-x-0.5", active && "text-[#52d98b]")} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Sidebar({ items }: { items: SidebarItem[] }) {
  const isDesktop = useIsDesktop();

  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 overflow-hidden border-r border-white/10 bg-[#050807] text-white md:block">
      {isDesktop && <FooterScene />}
      <div className="relative z-10 flex h-full flex-col">
        <div className="flex h-14 items-center border-b border-white/10 px-5">
          <Logo href="/dashboard" />
        </div>
        <div className="flex-1 overflow-y-auto">
          <NavLinks items={items} />
        </div>
      </div>
    </aside>
  );
}

export function MobileNav({ items }: { items: SidebarItem[] }) {
  return (
    <Sheet>
      <SheetTrigger
        aria-label="Open navigation"
        className="grid size-10 place-items-center rounded-md transition-transform duration-300 hover:rotate-90 hover:bg-muted md:hidden"
      >
        <Menu className="size-5" />
      </SheetTrigger>
      <SheetContent side="left" className="w-72 gap-0 border-white/10 bg-[#050807] p-0 text-white">
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <FooterScene />
        <div className="relative flex h-full flex-col">
          <div className="flex h-14 items-center border-b border-white/10 px-5">
            <Logo href="/dashboard" />
          </div>
          <div className="flex-1 overflow-y-auto">
            <NavLinks items={items} />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
