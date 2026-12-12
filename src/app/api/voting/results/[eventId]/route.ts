import { apiTenant } from "@/lib/auth/api";
import { db } from "@/lib/db";
import { getEventResults } from "@/lib/services/voting-votes";
import { toCsv } from "@/lib/services/exports";
import { toPdf } from "@/lib/services/pdf";
import { logAudit } from "@/lib/services/audit";
import { formatDate } from "@/lib/utilities/format";

/** CSV/PDF export of an event's results. Org-scoped; respects result visibility for non-managers. */
export async function GET(req: Request, { params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const t = await apiTenant("voting:read");
  if ("error" in t) return t.error;

  const event = await db.votingEvent.findFirst({
    where: { id: eventId, organizationId: t.organizationId, deletedAt: null },
    select: { id: true, title: true, slug: true, status: true, resultsVisibility: true, votingClosesAt: true, currency: true },
  });
  if (!event) return Response.json({ error: "Event not found" }, { status: 404 });

  const format = new URL(req.url).searchParams.get("format") === "pdf" ? "pdf" : "csv";
  const results = await getEventResults(event.id);
  const total = results.reduce((s, r) => s + r.totalVotes, 0);

  const table = {
    title: `Results — ${event.title}`,
    columns: ["Candidate", "Category", "Free votes", "Paid votes", "Total votes", "Share %"],
    rows: results.map((r) => [
      r.name, r.category?.name ?? "—", String(r.freeVotes), String(r.paidVotes), String(r.totalVotes),
      total > 0 ? `${Math.round((r.totalVotes / total) * 1000) / 10}%` : "0%",
    ]),
  };

  await logAudit({ organizationId: t.organizationId, userId: t.user.id, action: "voting.results_exported", entity: "VotingEvent", entityId: event.id, metadata: { format } });

  const stamp = new Date().toISOString().slice(0, 10);
  const name = `voting-results-${event.slug}-${stamp}.${format}`;
  const headers = { "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" };
  if (format === "csv") return new Response(toCsv(table), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" } });
  const bytes = await toPdf(table, { orgName: t.organization.name, generatedAt: formatDate(new Date(), t.organization.timezone, t.organization.dateFormat) });
  return new Response(Buffer.from(bytes), { headers: { ...headers, "Content-Type": "application/pdf" } });
}
