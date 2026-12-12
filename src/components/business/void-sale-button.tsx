"use client";

import { Button } from "@/components/ui/button";
import { useRun } from "@/components/use-run";
import { voidSale } from "@/app/(dashboard)/business/pos/actions";

export function VoidSaleButton({ id, number }: { id: string; number: string }) {
  const { pending, run } = useRun();
  return (
    <Button size="sm" variant="ghost" disabled={pending} onClick={() => { if (confirm(`Void ${number}? Stock will be returned.`)) run(() => voidSale(id), "Sale voided"); }}>
      Void
    </Button>
  );
}
