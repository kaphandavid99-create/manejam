import { apiTenant } from "@/lib/auth/api";
import { roleHasPermission, type Permission } from "@/lib/permissions";
import { db } from "@/lib/db";

type Hit = { type: string; label: string; sub: string; href: string };
const TAKE = 5;

export async function GET(req: Request) {
  const t = await apiTenant();
  if ("error" in t) return t.error;
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 60);
  if (q.length < 2) return Response.json({ results: [] });

  const { organizationId, organization: org, role } = t;
  const can = (p: Permission) => roleHasPermission(role, p);
  const like = { contains: q, mode: "insensitive" as const };
  const jobs: Promise<Hit[]>[] = [];

  if (org.type === "SCHOOL") {
    if (can("students:read")) {
      jobs.push(db.student.findMany({
        where: { organizationId, deletedAt: null, OR: [{ firstName: like }, { lastName: like }, { admissionNumber: like }] }, take: TAKE, select: { id: true, firstName: true, lastName: true, admissionNumber: true },
      }).then((r) => r.map((s) => ({ type: "Student", label: `${s.firstName} ${s.lastName}`, sub: s.admissionNumber, href: `/school/students/${s.id}` }))));
    }
    if (can("teachers:read")) {
      jobs.push(db.teacher.findMany({
        where: { organizationId, deletedAt: null, OR: [{ firstName: like }, { lastName: like }] }, take: TAKE, select: { firstName: true, lastName: true },
      }).then((r) => r.map((x) => ({ type: "Teacher", label: `${x.firstName} ${x.lastName}`, sub: "", href: "/school/teachers" }))));
    }
  } else {
    if (can("products:read")) {
      jobs.push(db.product.findMany({
        where: { organizationId, deletedAt: null, OR: [{ name: like }, { sku: like }, { barcode: like }] }, take: TAKE, select: { name: true, sku: true },
      }).then((r) => r.map((p) => ({ type: "Product", label: p.name, sub: p.sku, href: `/business/products?q=${encodeURIComponent(p.sku)}` }))));
    }
    if (can("customers:read")) {
      jobs.push(db.customer.findMany({
        where: { organizationId, deletedAt: null, OR: [{ name: like }, { phone: like }, { email: like }] }, take: TAKE, select: { name: true, phone: true },
      }).then((r) => r.map((c) => ({ type: "Customer", label: c.name, sub: c.phone ?? "", href: "/business/customers" }))));
    }
    if (can("sales:read")) {
      jobs.push(db.sale.findMany({ where: { organizationId, number: like }, take: TAKE, select: { number: true, status: true } })
        .then((r) => r.map((s) => ({ type: "Sale", label: s.number, sub: s.status, href: "/business/sales" }))));
    }
    if (can("employees:read")) {
      jobs.push(db.employee.findMany({
        where: { organizationId, deletedAt: null, OR: [{ firstName: like }, { lastName: like }] }, take: TAKE, select: { firstName: true, lastName: true, position: true },
      }).then((r) => r.map((e) => ({ type: "Employee", label: `${e.firstName} ${e.lastName}`, sub: e.position ?? "", href: "/business/employees" }))));
    }
  }
  return Response.json({ results: (await Promise.all(jobs)).flat() });
}
