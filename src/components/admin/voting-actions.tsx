"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { adminSetEventStatus, adminUpdatePayout, adminRefundPayment } from "@/app/admin/voting-actions";

export function SuspendEventButton({ eventId, suspended }: { eventId: string; suspended: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button variant={suspended ? "outline" : "destructive"} size="sm" disabled={pending}
      onClick={() => start(async () => {
        const r = await adminSetEventStatus(eventId, !suspended);
        if (r.ok) { toast.success(suspended ? "Event restored" : "Event suspended"); router.refresh(); }
        else toast.error(r.error);
      })}>
      {suspended ? "Restore" : "Suspend"}
    </Button>
  );
}

export function PayoutActions({ payoutId, status }: { payoutId: string; status: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, msg: string) =>
    start(async () => {
      const r = await fn();
      if (r.ok) { toast.success(msg); router.refresh(); } else toast.error(r.error);
    });

  if (status === "PAID" || status === "REJECTED" || status === "CANCELLED") return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {status === "PENDING" && (
        <Button size="sm" disabled={pending} onClick={() => run(() => adminUpdatePayout(payoutId, "APPROVED"), "Payout approved")}>Approve</Button>
      )}
      <Button size="sm" variant="secondary" disabled={pending}
        onClick={() => {
          const ref = prompt("Payment reference (optional):");
          if (ref === null) return;
          run(() => adminUpdatePayout(payoutId, "PAID", ref), "Marked as paid");
        }}>
        Mark paid
      </Button>
      <Button size="sm" variant="destructive" disabled={pending}
        onClick={() => {
          if (!confirm("Reject this payout? The organizer's balance will be restored.")) return;
          run(() => adminUpdatePayout(payoutId, "REJECTED"), "Payout rejected");
        }}>
        Reject
      </Button>
    </div>
  );
}

export function RefundPaymentButton({ paymentId }: { paymentId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button variant="outline" size="sm" disabled={pending}
      onClick={() => {
        const reason = prompt("Refund reason (optional):");
        if (reason === null) return;
        start(async () => {
          const r = await adminRefundPayment(paymentId, reason || undefined);
          if (r.ok) { toast.success("Payment refunded and votes removed"); router.refresh(); }
          else toast.error(r.error);
        });
      }}>
      Refund
    </Button>
  );
}
