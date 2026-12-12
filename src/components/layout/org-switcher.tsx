"use client";

import { useTransition } from "react";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import Link from "next/link";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { switchOrganization } from "@/components/layout/org-actions";

export function OrgSwitcher({ organizations, activeId }: { organizations: { id: string; name: string }[]; activeId: string }) {
  const [pending, start] = useTransition();
  const active = organizations.find((o) => o.id === activeId);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={pending}
        className="group flex h-9 max-w-[14rem] items-center gap-2 rounded-md border bg-card px-3 text-sm font-medium transition-colors hover:bg-muted"
      >
        <span className="truncate">{active?.name ?? "Select workspace"}</span>
        <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-y-0.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        {organizations.map((o) => (
          <DropdownMenuItem key={o.id} onClick={() => start(() => switchOrganization(o.id))}>
            <span className="flex-1 truncate">{o.name}</span>
            {o.id === activeId && <Check className="size-4 text-brand" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem render={<Link href="/onboarding?new=1" />}>
          <Plus className="size-4" /> New organization
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
