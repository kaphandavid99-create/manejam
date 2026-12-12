import { z } from "zod";

const text = z.string().trim().max(200).optional().or(z.literal(""));
const email = z.string().trim().email("Invalid email").optional().or(z.literal(""));
const money = z.coerce.number().min(0, "Must not be negative").max(1_000_000_000_000);
const positive = z.coerce.number().positive("Must be greater than zero").max(1_000_000_000_000);
const qty = z.coerce.number().int("Whole numbers only").positive().max(1_000_000);
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date");
const method = z.enum(["CASH", "BANK_TRANSFER", "MTN_MOMO", "ORANGE_MONEY", "CARD", "CREDIT", "OTHER"]);

export const productSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(150),
  sku: z.string().trim().min(1, "SKU is required").max(50),
  barcode: z.string().trim().max(50).optional().or(z.literal("")),
  categoryName: z.string().trim().max(60).optional().or(z.literal("")),
  purchasePrice: money,
  sellingPrice: money,
  minStock: z.coerce.number().int().min(0).max(1_000_000).default(0),
  trackStock: z.boolean().default(true),
});

export const stockAdjustSchema = z.object({
  productId: z.string().min(1),
  warehouseId: z.string().min(1),
  delta: z.coerce.number().int().refine((n) => n !== 0, "Quantity can't be zero").refine((n) => Math.abs(n) <= 1_000_000),
  note: z.string().trim().max(200).optional().or(z.literal("")),
});

export const warehouseSchema = z.object({ name: z.string().trim().min(1, "Name is required").max(80), location: text });

export const transferSchema = z
  .object({
    productId: z.string().min(1),
    fromWarehouseId: z.string().min(1, "Select a source warehouse"),
    toWarehouseId: z.string().min(1, "Select a destination warehouse"),
    quantity: qty,
    note: text,
  })
  .refine((v) => v.fromWarehouseId !== v.toWarehouseId, { message: "Source and destination must differ" });

export const stocktakeSchema = z.object({
  warehouseId: z.string().min(1, "Select a warehouse"),
  note: text,
  counts: z.array(z.object({ productId: z.string().min(1), counted: z.coerce.number().int().min(0).max(1_000_000) })).min(1, "Count at least one product").max(500),
});

export const returnSchema = z.object({
  saleId: z.string().min(1),
  items: z.array(z.object({ saleItemId: z.string().min(1), quantity: qty })).min(1, "Select at least one item").max(200),
  method: method.default("OTHER"),
  reference: z.string().trim().max(100).optional().or(z.literal("")),
});

export const partySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email,
  phone: text,
  address: text,
  creditLimit: money.optional(),
});

export const saleSchema = z.object({
  warehouseId: z.string().min(1),
  customerId: z.string().optional().or(z.literal("")),
  items: z.array(z.object({ productId: z.string().min(1), quantity: qty, discount: money.default(0) })).min(1, "Add at least one item").max(200),
  discount: money.default(0),
  payment: z.object({ method, amount: money, reference: z.string().trim().max(100).optional().or(z.literal("")) }),
});

export const purchaseSchema = z.object({
  supplierId: z.string().min(1, "Select a supplier"),
  warehouseId: z.string().min(1, "Select a warehouse"),
  note: text,
  items: z.array(z.object({ productId: z.string().min(1), quantity: qty, unitCost: money })).min(1, "Add at least one item").max(200),
});

export const purchasePaymentSchema = z.object({ purchaseId: z.string().min(1), amount: positive });

export const expenseSchema = z.object({
  description: z.string().trim().min(1, "Description is required").max(200),
  amount: positive,
  incurredAt: dateStr,
  categoryName: z.string().trim().max(60).optional().or(z.literal("")),
  recurrence: z.enum(["NONE", "WEEKLY", "MONTHLY", "YEARLY"]).default("NONE"),
});

export const employeeSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  email,
  phone: text,
  position: text,
  departmentName: z.string().trim().max(60).optional().or(z.literal("")),
  hireDate: dateStr.optional().or(z.literal("")),
  baseSalary: money.default(0),
});

export const leaveSchema = z
  .object({ employeeId: z.string().min(1), startDate: dateStr, endDate: dateStr, reason: text })
  .refine((v) => v.endDate >= v.startDate, { message: "End date can't be before start date" });

export const payrollRunSchema = z.object({ period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM"), deductionsPercent: z.coerce.number().min(0).max(100).default(0) });
