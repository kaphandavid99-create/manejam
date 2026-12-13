import { bankTransfer } from "@/lib/payments/providers/bank-transfer";
import { card } from "@/lib/payments/providers/card";
import { mtnMomo } from "@/lib/payments/providers/mtn-momo";
import { orangeMoney } from "@/lib/payments/providers/orange-money";
import { quatapay } from "@/lib/payments/providers/quatapay";
import type { PaymentProvider, ProviderId } from "@/lib/payments/types";

const PROVIDERS: PaymentProvider[] = [quatapay, mtnMomo, orangeMoney, card, bankTransfer];

export function getProvider(id: string): PaymentProvider | undefined {
  return PROVIDERS.find((p) => p.id === id);
}

export function listProviders() {
  return PROVIDERS.map((p) => ({ id: p.id as ProviderId, label: p.label, kind: p.kind, configured: p.isConfigured(), hint: p.setupHint }));
}

/** End of the paid period. Renewing early extends from the current end instead of losing the remaining time. */
export function computePeriodEnd(now: Date, currentEnd: Date | null, period: "MONTHLY" | "YEARLY"): Date {
  const start = currentEnd && currentEnd.getTime() > now.getTime() ? currentEnd : now;
  const end = new Date(start);
  if (period === "YEARLY") end.setUTCFullYear(end.getUTCFullYear() + 1);
  else end.setUTCMonth(end.getUTCMonth() + 1);
  return end;
}
