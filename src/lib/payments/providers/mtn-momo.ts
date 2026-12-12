import { randomUUID } from "node:crypto";
import { ProviderError, ProviderNotConfiguredError, type PaymentProvider } from "@/lib/payments/types";

const HINT = "Set MTN_MOMO_SUBSCRIPTION_KEY, MTN_MOMO_API_USER and MTN_MOMO_API_KEY (MTN MoMo Collection API). Optional: MTN_MOMO_BASE_URL, MTN_MOMO_TARGET_ENV, MTN_MOMO_CURRENCY.";

function cfg() {
  const subscriptionKey = process.env.MTN_MOMO_SUBSCRIPTION_KEY;
  const apiUser = process.env.MTN_MOMO_API_USER;
  const apiKey = process.env.MTN_MOMO_API_KEY;
  if (!subscriptionKey || !apiUser || !apiKey) return null;
  const base = (process.env.MTN_MOMO_BASE_URL ?? "https://sandbox.momodeveloper.mtn.com").replace(/\/$/, "");
  return {
    subscriptionKey, apiUser, apiKey,
    base,
    env: process.env.MTN_MOMO_TARGET_ENV ?? "sandbox",
    // The MTN sandbox only accepts EUR; production uses the invoice currency.
    currency: process.env.MTN_MOMO_CURRENCY,
    sandbox: base.includes("sandbox.momodeveloper"),
  };
}

/** MTN's gateway WAF rejects payer messages containing characters like parentheses. */
function sanitizeMessage(s: string) {
  const cleaned = s.replace(/[^A-Za-z0-9 .,\-_:]/g, " ").replace(/\s+/g, " ").trim();
  return (cleaned || "Payment").slice(0, 160);
}

async function token(c: NonNullable<ReturnType<typeof cfg>>) {
  const res = await fetch(`${c.base}/collection/token/`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${c.apiUser}:${c.apiKey}`).toString("base64")}`, "Ocp-Apim-Subscription-Key": c.subscriptionKey },
  });
  if (!res.ok) throw new ProviderError("MTN MoMo rejected our credentials.");
  return ((await res.json()) as { access_token: string }).access_token;
}

export const mtnMomo: PaymentProvider = {
  id: "MTN_MOMO",
  label: "MTN Mobile Money",
  kind: "mobile",
  setupHint: HINT,
  isConfigured: () => cfg() !== null,

  async initiate(input) {
    const c = cfg();
    if (!c) throw new ProviderNotConfiguredError("MTN Mobile Money", HINT);
    const phone = input.payerPhone?.replace(/[^\d]/g, "");
    if (!phone || phone.length < 8) throw new ProviderError("Enter the MTN number to charge, including country code (e.g. 2376XXXXXXXX).");
    const providerRef = randomUUID();
    const res = await fetch(`${c.base}/collection/v1_0/requesttopay`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${await token(c)}`, "X-Reference-Id": providerRef, "X-Target-Environment": c.env,
        "Ocp-Apim-Subscription-Key": c.subscriptionKey, "Content-Type": "application/json",
        ...(input.callbackUrl ? { "X-Callback-Url": input.callbackUrl } : {}),
      },
      body: JSON.stringify({
        amount: input.amount, currency: c.currency ?? (c.sandbox ? "EUR" : input.currency), externalId: input.reference,
        payer: { partyIdType: "MSISDN", partyId: phone }, payerMessage: sanitizeMessage(input.description), payeeNote: input.reference,
      }),
    });
    if (res.status !== 202) {
      const body = (await res.json().catch(() => null)) as { message?: string; code?: string } | null;
      console.error("MTN MoMo requesttopay failed", res.status, JSON.stringify({ code: body?.code, message: body?.message }));
      const detail = body?.message ? ` (${body.code ? `${body.code}: ` : ""}${body.message})` : "";
      throw new ProviderError(`MTN MoMo could not start the payment${detail}. Check the phone number and try again.`);
    }
    const sandboxHint = c.sandbox ? " Sandbox test numbers: 56733123453 approves, 46733123454 stays pending, others fail." : "";
    return { providerRef, status: "PENDING", message: `Approve the payment prompt on the customer's phone, then check the status.${sandboxHint}` };
  },

  async verify(providerRef) {
    const c = cfg();
    if (!c) throw new ProviderNotConfiguredError("MTN Mobile Money", HINT);
    const res = await fetch(`${c.base}/collection/v1_0/requesttopay/${encodeURIComponent(providerRef)}`, {
      headers: { Authorization: `Bearer ${await token(c)}`, "X-Target-Environment": c.env, "Ocp-Apim-Subscription-Key": c.subscriptionKey },
    });
    if (!res.ok) throw new ProviderError("Could not read the payment status from MTN MoMo.");
    const body = (await res.json()) as { status: string; reason?: string | { code?: string } };
    if (body.status === "SUCCESSFUL") return { status: "SUCCEEDED" };
    if (body.status === "FAILED") return { status: "FAILED", reason: typeof body.reason === "string" ? body.reason : body.reason?.code };
    return { status: "PENDING" };
  },
};
