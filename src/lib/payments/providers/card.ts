import { ProviderNotConfiguredError, type PaymentProvider } from "@/lib/payments/types";

const HINT = "The card adapter is not implemented yet. Choose a card processor (e.g. Stripe, Flutterwave, CinetPay), add its keys, and implement initiate/verify in src/lib/payments/providers/card.ts.";

export const card: PaymentProvider = {
  id: "CARD",
  label: "Card",
  kind: "card",
  setupHint: HINT,
  isConfigured: () => false,
  async initiate() { throw new ProviderNotConfiguredError("Card payments", HINT); },
  async verify() { throw new ProviderNotConfiguredError("Card payments", HINT); },
};
