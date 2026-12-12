import { describe, expect, it } from "vitest";
import { computeSaleTotals, nextNumber } from "@/lib/services/inventory";
import { saleSchema, productSchema, payrollRunSchema, leaveSchema } from "@/lib/validation/business";

describe("sale totals", () => {
  it("applies line and sale discounts", () => {
    const r = computeSaleTotals([{ unitPrice: 10, quantity: 3, discount: 5 }, { unitPrice: 2.5, quantity: 2, discount: 0 }], 5);
    expect(r.subtotal.toNumber()).toBe(30);
    expect(r.total.toNumber()).toBe(25);
  });
});

describe("document numbers", () => {
  it("is deterministic per count and attempt", () => {
    expect(nextNumber("INV", 0)).toBe(nextNumber("INV", 0));
    expect(nextNumber("INV", 0, 1)).not.toBe(nextNumber("INV", 0, 0));
    expect(nextNumber("PO", 4).startsWith("PO-")).toBe(true);
  });
});

describe("business validation", () => {
  it("rejects empty carts and negative money", () => {
    expect(saleSchema.safeParse({ warehouseId: "w", items: [], payment: { method: "CASH", amount: 1 } }).success).toBe(false);
    expect(saleSchema.safeParse({ warehouseId: "w", items: [{ productId: "p", quantity: 1 }], payment: { method: "CASH", amount: -1 } }).success).toBe(false);
  });
  it("rejects fractional quantities", () => {
    expect(saleSchema.safeParse({ warehouseId: "w", items: [{ productId: "p", quantity: 1.5 }], payment: { method: "CASH", amount: 1 } }).success).toBe(false);
  });
  it("requires product SKU", () => {
    expect(productSchema.safeParse({ name: "x", sku: "", purchasePrice: 1, sellingPrice: 2 }).success).toBe(false);
  });
  it("validates payroll period and leave dates", () => {
    expect(payrollRunSchema.safeParse({ period: "2025-13" }).success).toBe(false);
    expect(payrollRunSchema.safeParse({ period: "2025-06", deductionsPercent: 10 }).success).toBe(true);
    expect(leaveSchema.safeParse({ employeeId: "e", startDate: "2025-06-10", endDate: "2025-06-09" }).success).toBe(false);
  });
});
