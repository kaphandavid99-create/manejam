"use client";

import { useEffect, useState } from "react";
import { checkInvoice } from "@/app/(dashboard)/settings/billing/actions";

type State = "checking" | "paid" | "failed" | "pending";

/** Polls an invoice after the customer returns from a hosted checkout (e.g. QuataPay). */
export function CheckoutReturn({ invoiceId, failed }: { invoiceId: string; failed?: boolean }) {
  const [state, setState] = useState<State>(failed ? "failed" : "checking");
  const [error, setError] = useState("");

  useEffect(() => {
    if (failed) return;
    let tries = 0;
    let stopped = false;
    const t = setInterval(async () => {
      tries++;
      const r = await checkInvoice(invoiceId);
      if (stopped) return;
      if (r.ok && r.status === "PAID") {
        stopped = true; clearInterval(t); setState("paid");
      } else if (!r.ok || tries > 36) {
        stopped = true; clearInterval(t);
        if (!r.ok) { setError(r.error ?? "Payment was not completed."); setState("failed"); }
        else setState("pending");
      }
    }, 5000);
    return () => { stopped = true; clearInterval(t); };
  }, [invoiceId, failed]);

  if (state === "checking") {
    return <p className="rounded-lg bg-blue-500/10 px-3 py-2 text-sm text-blue-700 dark:text-blue-400">Confirming your payment… this can take a few seconds after you return from checkout.</p>;
  }
  if (state === "paid") {
    return <p className="rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400">Payment received — your plan is now active.</p>;
  }
  if (state === "failed") {
    return <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400">{error || "The payment was not completed. You can try again below."}</p>;
  }
  return <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">Still waiting for confirmation — check again in a moment.</p>;
}
