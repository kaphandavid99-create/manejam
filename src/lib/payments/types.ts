export type PaymentOutcome = "PENDING" | "SUCCEEDED" | "FAILED";

export type InitiateInput = {
  amount: string;
  currency: string;
  /** Our invoice number; sent to the provider as the external id. */
  reference: string;
  description: string;
  payerPhone?: string;
  callbackUrl?: string;
  /** Hosted-checkout providers: where to send the customer's browser afterwards. */
  returnUrl?: string;
  cancelUrl?: string;
  failureUrl?: string;
  /** Hosted-checkout providers: how long the payment intent stays open. */
  expiresInMinutes?: number;
};

export type InitiateResult = { providerRef: string; status: PaymentOutcome; message: string; checkoutUrl?: string };
export type VerifyResult = { status: PaymentOutcome; reason?: string };

export type ProviderId = "MTN_MOMO" | "QUATAPAY" | "ORANGE_MONEY" | "CARD" | "BANK_TRANSFER";

export interface PaymentProvider {
  id: ProviderId;
  label: string;
  /** Mobile providers need the payer's phone number; manual ones need an admin to confirm. */
  kind: "mobile" | "card" | "manual";
  /** True only when an adapter exists AND its credentials are present. */
  isConfigured(): boolean;
  /** Shown to admins when the provider is not available. */
  setupHint: string;
  initiate(input: InitiateInput): Promise<InitiateResult>;
  verify(providerRef: string): Promise<VerifyResult>;
}

export class ProviderNotConfiguredError extends Error {
  constructor(public provider: string, hint: string) {
    super(`${provider} is not configured. ${hint}`);
    this.name = "ProviderNotConfiguredError";
  }
}

export class ProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderError";
  }
}
