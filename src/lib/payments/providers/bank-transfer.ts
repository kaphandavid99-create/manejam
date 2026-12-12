import { randomUUID } from "node:crypto";
import { ProviderNotConfiguredError, type PaymentProvider } from "@/lib/payments/types";

const HINT = "Set BANK_TRANSFER_DETAILS to the account details customers should pay into (bank, account name and number).";

/** Manual flow: the customer pays offline and a platform admin confirms the invoice. */
export const bankTransfer: PaymentProvider = {
  id: "BANK_TRANSFER",
  label: "Bank transfer",
  kind: "manual",
  setupHint: HINT,
  isConfigured: () => Boolean(process.env.BANK_TRANSFER_DETAILS),

  async initiate(input) {
    const details = process.env.BANK_TRANSFER_DETAILS;
    if (!details) throw new ProviderNotConfiguredError("Bank transfer", HINT);
    return {
      providerRef: randomUUID(), status: "PENDING",
      message: `Transfer ${input.amount} ${input.currency} using reference ${input.reference}. ${details} Your plan activates once we confirm receipt.`,
    };
  },

  // Confirmation is manual, so there is nothing to poll.
  async verify() { return { status: "PENDING" }; },
};
