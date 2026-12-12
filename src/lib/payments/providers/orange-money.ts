import { ProviderNotConfiguredError, type PaymentProvider } from "@/lib/payments/types";

const HINT = "The Orange Money adapter is not implemented yet. Add your merchant credentials (ORANGE_MONEY_*) and implement initiate/verify in src/lib/payments/providers/orange-money.ts against the Orange Money API for your country.";

export const orangeMoney: PaymentProvider = {
  id: "ORANGE_MONEY",
  label: "Orange Money",
  kind: "mobile",
  setupHint: HINT,
  isConfigured: () => false,
  async initiate() { throw new ProviderNotConfiguredError("Orange Money", HINT); },
  async verify() { throw new ProviderNotConfiguredError("Orange Money", HINT); },
};
