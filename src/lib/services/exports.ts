import { db } from "@/lib/db";
import type { Organization } from "@/generated/prisma/client";
import type { Permission } from "@/lib/permissions";
import { formatDate } from "@/lib/utilities/format";

export type Table = { title: string; columns: string[]; rows: string[][] };
type Ctx = { org: Organization; canSeePayroll: boolean };

export type Dataset = {
  key: string;
  label: string;
  scope: "SCHOOL" | "BUSINESS";
  permission: Permission;
  load: (ctx: Ctx) => Promise<Table>;
};

const MAX_ROWS = 10_000;
const money = (v: { toString(): string }) => v.toString();

export const DATASETS: Dataset[] = [
  {
    key: "students", label: "Students", scope: "SCHOOL", permission: "students:read",
    async load({ org }) {
      const rows = await db.student.findMany({
        where: { organizationId: org.id, deletedAt: null }, orderBy: { lastName: "asc" }, take: MAX_ROWS,
        include: { enrollments: { take: 1, orderBy: { createdAt: "desc" }, include: { class: { select: { name: true } } } } },
      });
      return {
        title: "Students", columns: ["Admission no.", "First name", "Last name", "Class", "Gender", "Status", "Phone", "Enrolled"],
        rows: rows.map((s) => [s.admissionNumber, s.firstName, s.lastName, s.enrollments[0]?.class.name ?? "", s.gender ?? "", s.status, s.phone ?? "", formatDate(s.enrolledAt, org.timezone, org.dateFormat)]),
      };
    },
  },
  {
    key: "fees", label: "Fee balances", scope: "SCHOOL", permission: "fees:read",
    async load({ org }) {
      const rows = await db.studentFee.findMany({
        where: { organizationId: org.id }, orderBy: { createdAt: "desc" }, take: MAX_ROWS,
        select: {
          amountDue: true, discount: true, scholarship: true, amountPaid: true, status: true,
          student: { select: { admissionNumber: true, firstName: true, lastName: true } },
          feeStructure: { select: { name: true } },
        },
      });
      return {
        title: `Fee balances (${org.currency})`, columns: ["Admission no.", "Student", "Fee", "Due", "Discount", "Scholarship", "Paid", "Balance", "Status"],
        rows: rows.map((f) => [f.student.admissionNumber, `${f.student.firstName} ${f.student.lastName}`, f.feeStructure.name, money(f.amountDue), money(f.discount), money(f.scholarship), money(f.amountPaid), money(f.amountDue.minus(f.discount).minus(f.scholarship).minus(f.amountPaid)), f.status]),
      };
    },
  },
  {
    key: "products", label: "Inventory", scope: "BUSINESS", permission: "products:read",
    async load({ org }) {
      const [products, stock] = await Promise.all([
        db.product.findMany({
          where: { organizationId: org.id, deletedAt: null }, orderBy: { name: "asc" }, take: MAX_ROWS,
          select: { sku: true, name: true, purchasePrice: true, sellingPrice: true, trackStock: true, minStock: true, id: true, category: { select: { name: true } } },
        }),
        db.stock.groupBy({ by: ["productId"], where: { organizationId: org.id }, _sum: { quantity: true } }),
      ]);
      const qty = new Map(stock.map((s) => [s.productId, s._sum.quantity ?? 0]));
      return {
        title: `Inventory (${org.currency})`, columns: ["SKU", "Name", "Category", "Cost", "Price", "In stock", "Min stock"],
        rows: products.map((p) => [p.sku, p.name, p.category?.name ?? "", money(p.purchasePrice), money(p.sellingPrice), p.trackStock ? String(qty.get(p.id) ?? 0) : "n/a", String(p.minStock)]),
      };
    },
  },
  {
    key: "sales", label: "Sales", scope: "BUSINESS", permission: "sales:read",
    async load({ org }) {
      const rows = await db.sale.findMany({
        where: { organizationId: org.id }, orderBy: { createdAt: "desc" }, take: MAX_ROWS,
        select: { number: true, createdAt: true, status: true, total: true, amountPaid: true, customer: { select: { name: true } } },
      });
      return {
        title: `Sales (${org.currency})`, columns: ["Invoice", "Date", "Customer", "Total", "Paid", "Due", "Status"],
        rows: rows.map((s) => [s.number, formatDate(s.createdAt, org.timezone, org.dateFormat), s.customer?.name ?? "Walk-in", money(s.total), money(s.amountPaid), money(s.total.minus(s.amountPaid)), s.status]),
      };
    },
  },
  {
    key: "purchases", label: "Purchases", scope: "BUSINESS", permission: "purchases:read",
    async load({ org }) {
      const rows = await db.purchase.findMany({
        where: { organizationId: org.id }, orderBy: { createdAt: "desc" }, take: MAX_ROWS,
        select: { number: true, createdAt: true, status: true, total: true, amountPaid: true, supplier: { select: { name: true } } },
      });
      return {
        title: `Purchases (${org.currency})`, columns: ["Number", "Date", "Supplier", "Total", "Paid", "Status"],
        rows: rows.map((p) => [p.number, formatDate(p.createdAt, org.timezone, org.dateFormat), p.supplier.name, money(p.total), money(p.amountPaid), p.status]),
      };
    },
  },
  {
    key: "customers", label: "Customers", scope: "BUSINESS", permission: "customers:read",
    async load({ org }) {
      const rows = await db.customer.findMany({
        where: { organizationId: org.id, deletedAt: null }, orderBy: { name: "asc" }, take: MAX_ROWS,
        select: { name: true, email: true, phone: true, address: true, creditLimit: true },
      });
      return {
        title: "Customers", columns: ["Name", "Email", "Phone", "Address", "Credit limit"],
        rows: rows.map((c) => [c.name, c.email ?? "", c.phone ?? "", c.address ?? "", money(c.creditLimit)]),
      };
    },
  },
  {
    key: "expenses", label: "Expenses", scope: "BUSINESS", permission: "expenses:read",
    async load({ org }) {
      const rows = await db.expense.findMany({
        where: { organizationId: org.id, deletedAt: null }, orderBy: { incurredAt: "desc" }, take: MAX_ROWS,
        select: { incurredAt: true, description: true, amount: true, recurrence: true, category: { select: { name: true } } },
      });
      return {
        title: `Expenses (${org.currency})`, columns: ["Date", "Description", "Category", "Amount", "Recurrence"],
        rows: rows.map((e) => [formatDate(e.incurredAt, "UTC", org.dateFormat), e.description, e.category?.name ?? "", money(e.amount), e.recurrence]),
      };
    },
  },
  {
    key: "employees", label: "Employees", scope: "BUSINESS", permission: "employees:read",
    async load({ org, canSeePayroll }) {
      const rows = await db.employee.findMany({
        where: { organizationId: org.id, deletedAt: null }, orderBy: { lastName: "asc" }, take: MAX_ROWS,
        select: { firstName: true, lastName: true, position: true, email: true, phone: true, baseSalary: true, department: { select: { name: true } } },
      });
      const columns = ["First name", "Last name", "Position", "Department", "Email", "Phone", ...(canSeePayroll ? ["Base salary"] : [])];
      return {
        title: "Employees", columns,
        rows: rows.map((e) => [e.firstName, e.lastName, e.position ?? "", e.department?.name ?? "", e.email ?? "", e.phone ?? "", ...(canSeePayroll ? [money(e.baseSalary)] : [])]),
      };
    },
  },
];

/** Quotes a CSV field and neutralises spreadsheet formula injection. */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(t: Table): string {
  return "\uFEFF" + [t.columns, ...t.rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
