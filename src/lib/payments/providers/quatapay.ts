import { ProviderError, ProviderNotConfiguredError, type PaymentProvider } from "@/lib/payments/types";

const HINT = "Set QUATAPAY_API_KEY (qpay_live_… for live, qpay_test_… for sandbox — QuataPay → Developer). Optional: QUATAPAY_BASE_URL.";

type QuataPayConfig = { apiKey: string; sandbox: boolean; base: string };

function cfg(): QuataPayConfig | null {
  const apiKey = process.env.QUATAPAY_API_KEY;
  if (!apiKey) return null;
  // Test vs live is chosen by the key prefix AND the path — the wrong pairing answers 403.
  const sandbox = apiKey.startsWith("qpay_test_");
  const base = (process.env.QUATAPAY_BASE_URL ?? "https://api.quatapay.com/api/v1").replace(/\/$/, "");
  return { apiKey, sandbox, base };
}

/** order_reference allows only letters, digits, space and `_ # . / -` (1–64 chars). */
function orderReference(ref: string) {
  const clean = ref.replace(/[^A-Za-z0-9 _#./-]/g, "-").slice(0, 64);
  return clean || undefined;
}

type Envelope<T> = { success: boolean; data: T | null; error: string | null };

async function call<T>(c: QuataPayConfig, method: string, path: string, body?: unknown, idempotencyKey?: string): Promise<T> {
  const res = await fetch(`${c.base}${c.sandbox ? "/gateway/sandbox" : "/gateway"}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${c.apiKey}`,
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const json = (await res.json().catch(() => null)) as (Envelope<T> & { details?: unknown }) | null;
  if (!res.ok || !json?.success) {
    const detail = json?.error ?? `HTTP ${res.status}`;
    console.error("QuataPay request failed", res.status, method, path, JSON.stringify({ error: json?.error, code: (json as { code?: string } | null)?.code, requestId: res.headers.get("x-request-id") }));
    throw new ProviderError(`QuataPay could not process the payment (${detail}).`);
  }
  return json.data as T;
}

type PaymentIntent = {
  id: string;
  slug: string;
  status: string;
  amount: number;
  currency: string;
  failure_reason?: string | null;
};

export const quatapay: PaymentProvider = {
  id: "QUATAPAY",
  label: "QuataPay",
  kind: "card",
  setupHint: HINT,
  isConfigured: () => cfg() !== null,

  async initiate(input) {
    const c = cfg();
    if (!c) throw new ProviderNotConfiguredError("QuataPay", HINT);
    const amount = Math.round(Number(input.amount));
    if (!Number.isFinite(amount) || amount < 1 || amount > 100_000_000_000) {
      throw new ProviderError("QuataPay needs a whole-number XAF amount.");
    }
    if (input.currency !== "XAF") {
      throw new ProviderError("QuataPay only accepts XAF payments.");
    }
    const data = await call<{ payment: PaymentIntent; checkout_url: string }>(c, "POST", "/payments", {
      amount,
      currency: "XAF",
      description: input.description.slice(0, 2000),
      customer_reference: input.reference.slice(0, 120),
      order_reference: orderReference(input.reference),
      ...(input.returnUrl ? { return_url: input.returnUrl } : {}),
      ...(input.cancelUrl ? { cancel_url: input.cancelUrl } : {}),
      ...(input.failureUrl ? { failure_url: input.failureUrl } : {}),
      ...(input.expiresInMinutes ? { expires_in_minutes: Math.min(1440, Math.max(1, Math.floor(input.expiresInMinutes))) } : {}),
      ...(input.callbackUrl ? { webhook_url: input.callbackUrl } : {}),
    }, input.reference);

    const payment = data?.payment;
    if (!payment?.id || !data.checkout_url) throw new ProviderError("QuataPay did not return a checkout link.");
    return {
      providerRef: payment.id,
      status: "PENDING",
      checkoutUrl: data.checkout_url,
      message: c.sandbox
        ? `Sandbox mode: test checkouts cannot be paid in a browser. Simulate with POST /gateway/sandbox/payments/${payment.slug}/simulate {"outcome":"succeeded"} (test key).`
        : "Complete the payment on the secure QuataPay checkout page (Mobile Money or wallet).",
    };
  },

  async verify(providerRef) {
    const c = cfg();
    if (!c) throw new ProviderNotConfiguredError("QuataPay", HINT);
    const data = await call<PaymentIntent>(c, "GET", `/payments/${encodeURIComponent(providerRef)}`);
    if (!data) throw new ProviderError("QuataPay returned no payment.");
    if (data.status === "succeeded") return { status: "SUCCEEDED" };
    if (data.status === "failed" || data.status === "cancelled" || data.status === "expired") {
      return { status: "FAILED", reason: data.failure_reason ?? data.status };
    }
    // requested / processing — the customer has not finished paying yet.
    return { status: "PENDING" };
  },
};
