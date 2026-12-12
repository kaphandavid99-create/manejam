import { apiTenant } from "@/lib/auth/api";
import { roleHasPermission } from "@/lib/permissions";
import { DATASETS, toCsv } from "@/lib/services/exports";
import { toPdf } from "@/lib/services/pdf";
import { logAudit } from "@/lib/services/audit";
import { formatDate } from "@/lib/utilities/format";

export async function GET(req: Request, { params }: { params: Promise<{ dataset: string }> }) {
  const { dataset: key } = await params;
  const ds = DATASETS.find((d) => d.key === key);
  if (!ds) return Response.json({ error: "Unknown dataset" }, { status: 404 });

  const t = await apiTenant("reports:read");
  if ("error" in t) return t.error;
  if (!roleHasPermission(t.role, ds.permission) || t.organization.type !== ds.scope) return Response.json({ error: "Forbidden" }, { status: 403 });

  const format = new URL(req.url).searchParams.get("format") === "pdf" ? "pdf" : "csv";
  const table = await ds.load({ org: t.organization, canSeePayroll: roleHasPermission(t.role, "payroll:read") });
  await logAudit({ organizationId: t.organizationId, userId: t.user.id, action: "report.exported", entity: "Report", metadata: { dataset: ds.key, format, rows: table.rows.length } });

  const stamp = new Date().toISOString().slice(0, 10);
  const name = `${ds.key}-${stamp}.${format}`;
  const headers = { "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" };
  if (format === "csv") return new Response(toCsv(table), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" } });
  const bytes = await toPdf(table, { orgName: t.organization.name, generatedAt: formatDate(new Date(), t.organization.timezone, t.organization.dateFormat) });
  return new Response(Buffer.from(bytes), { headers: { ...headers, "Content-Type": "application/pdf" } });
}
