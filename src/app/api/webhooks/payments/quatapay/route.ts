import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { refreshInvoice } from "@/lib/services/billing";
import { refreshVotingPayment } from "@/lib/services/voting-payments";

const TOLERANCE_SECONDS = 300;

/**
 * QuataPay signs `timestamp + "." + rawBody` with the endpoint's HMAC-SHA256 secret
 * (X-QuataPay-Timestamp / X-QuataPay-Signature headers). The body must be the exact
 * raw bytes — never re-serialized JSON.
 */
function validSignature(secret: string, rawBody: string, timestamp: string | null, signature: string | null) {
  if (!timestamp || !/^\d+$/.test(timestamp)) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp)) > TOLERANCE_SECONDS) return false;
  const expected = Buffer.from(
    `sha256=${createHmac("sha256", secret).update(`${timestamp}.`).update(rawBody).digest("hex")}`,
  );
  const provided = Buffer.from(signature ?? "");
  return expected.length === provided.length && timingSafeEqual(expected, provided);
}

/**
 * Even with a valid signature the body is only used to find the invoice or vote
 * payment — the real status is then fetched from QuataPay with our own API key.
 */
export async function POST(req: Request) {
  const secret = process.env.QUATAPAY_WEBHOOK_SECRET;
  if (!secret) return new Response("Webhook secret not configured", { status: 500 });

  const rawBody = await req.text();
  const ok = validSignature(
    secret, rawBody,
    req.headers.get("x-quatapay-timestamp"),
    req.headers.get("x-quatapay-signature"),
  );
  if (!ok) return new Response("Invalid signature", { status: 400 });

  const body = JSON.parse(rawBody) as {
    event?: string;
    data?: { id?: unknown; payment_id?: unknown; customer_reference?: unknown };
  };
  if (!body.event?.startsWith("gateway.payment.")) return new Response(null, { status: 200 });

  const reference = typeof body.data?.customer_reference === "string" ? body.data.customer_reference.slice(0, 120) : null;
  const providerRef = [body.data?.id, body.data?.payment_id].find((v): v is string => typeof v === "string") ?? null;
  const byProvider = providerRef ? [{ providerRef }] : [];

  const open = await db.invoice.findMany({
    where: { status: "OPEN", paymentMethod: "QUATAPAY", providerRef: { not: null }, OR: [{ number: reference ?? "" }, ...byProvider] },
    select: { id: true }, take: 5,
  });
  for (const inv of open) {
    try { await refreshInvoice(inv.id); } catch (err) { console.error("quatapay webhook invoice verify failed", err); }
  }

  // EXPIRED is included: QuataPay can confirm a Mobile Money payment after our local expiry.
  const votes = await db.votingPayment.findMany({
    where: { status: { in: ["PENDING", "EXPIRED"] }, provider: "QUATAPAY", providerRef: { not: null }, OR: [{ reference: reference ?? "" }, ...byProvider] },
    select: { id: true }, take: 5,
  });
  for (const v of votes) {
    try { await refreshVotingPayment(v.id); } catch (err) { console.error("quatapay webhook vote-payment verify failed", err); }
  }

  return new Response(null, { status: 200 });
}
