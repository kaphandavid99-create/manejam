import { db } from "@/lib/db";
import { refreshInvoice } from "@/lib/services/billing";
import { refreshVotingPaymentsByReference } from "@/lib/services/voting-payments";

/**
 * MTN callbacks are unsigned, so the body is never trusted: it is only used to find the
 * invoice or vote payment, whose real status is then fetched from MTN with our own credentials.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { externalId?: unknown } | null;
  const externalId = typeof body?.externalId === "string" ? body.externalId.slice(0, 50) : null;
  if (externalId) {
    const open = await db.invoice.findMany({ where: { number: externalId, status: "OPEN", paymentMethod: "MTN_MOMO", providerRef: { not: null } }, select: { id: true }, take: 5 });
    for (const inv of open) {
      try { await refreshInvoice(inv.id); } catch (err) { console.error("momo webhook verify failed", err); }
    }
    try { await refreshVotingPaymentsByReference(externalId); } catch (err) { console.error("momo webhook vote-payment verify failed", err); }
  }
  return new Response(null, { status: 200 });
}
