"use server";

import { revalidatePath } from "next/cache";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { logAudit } from "@/lib/services/audit";
import { assertWithinPlan } from "@/lib/services/limits";
import { applyStockMovement, ensureDefaultWarehouse } from "@/lib/services/inventory";
import { fail, firstIssue, UserError, type ActionResult } from "@/lib/actions";
import { productSchema, stockAdjustSchema, stocktakeSchema, transferSchema, warehouseSchema } from "@/lib/validation/business";

async function categoryId(tx: Prisma.TransactionClient, organizationId: string, name?: string) {
  if (!name) return null;
  const c = await tx.productCategory.upsert({
    where: { organizationId_name: { organizationId, name } },
    create: { organizationId, name },
    update: {},
  });
  return c.id;
}

export async function saveProduct(id: string | null, input: unknown): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("products:write");
    const p = productSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    if (!id) {
      const count = await db.product.count({ where: { organizationId, deletedAt: null } });
      await assertWithinPlan(organizationId, "maxProducts", count);
    }
    const product = await db.$transaction(async (tx) => {
      const data = {
        name: d.name, sku: d.sku, barcode: d.barcode || null, categoryId: await categoryId(tx, organizationId, d.categoryName),
        purchasePrice: new Prisma.Decimal(d.purchasePrice), sellingPrice: new Prisma.Decimal(d.sellingPrice), minStock: d.minStock, trackStock: d.trackStock,
      };
      if (!id) return tx.product.create({ data: { organizationId, ...data } });
      const res = await tx.product.updateMany({ where: { id, organizationId, deletedAt: null }, data });
      if (res.count === 0) throw new Error("not-found");
      return { id };
    });
    await logAudit({ organizationId, userId: user.id, action: id ? "product.updated" : "product.created", entity: "Product", entityId: product.id });
    revalidatePath("/business/products");
    return { ok: true };
  } catch (err) {
    if (err instanceof Error && err.message === "not-found") return { ok: false, error: "Product not found" };
    return fail(err);
  }
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("products:write");
    const res = await db.product.updateMany({ where: { id, organizationId, deletedAt: null }, data: { deletedAt: new Date(), isActive: false } });
    if (res.count === 0) return { ok: false, error: "Product not found" };
    await logAudit({ organizationId, userId: user.id, action: "product.deleted", entity: "Product", entityId: id });
    revalidatePath("/business/products");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function adjustStock(input: unknown): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("inventory:write");
    const p = stockAdjustSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    await db.$transaction(async (tx) => {
      const [product, wh] = await Promise.all([
        tx.product.findFirst({ where: { id: d.productId, organizationId, deletedAt: null }, select: { id: true, name: true } }),
        tx.warehouse.findFirst({ where: { id: d.warehouseId, organizationId }, select: { id: true } }),
      ]);
      if (!product || !wh) throw new Error("not-found");
      await applyStockMovement(tx, { organizationId, productId: product.id, warehouseId: wh.id, delta: d.delta, type: "ADJUSTMENT", note: d.note || null, userId: user.id }, product.name);
    });
    await logAudit({ organizationId, userId: user.id, action: "stock.adjusted", entity: "Product", entityId: d.productId, metadata: { delta: d.delta } });
    revalidatePath("/business/products");
    return { ok: true };
  } catch (err) {
    if (err instanceof Error && err.message === "not-found") return { ok: false, error: "Product or warehouse not found" };
    return fail(err);
  }
}

export async function createWarehouse(input: unknown): Promise<ActionResult> {
  try {
    const { organizationId } = await requireTenant("inventory:write");
    const p = warehouseSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const count = await db.warehouse.count({ where: { organizationId } });
    await assertWithinPlan(organizationId, "maxWarehouses", count);
    await db.warehouse.create({ data: { organizationId, name: p.data.name, location: p.data.location || null, isDefault: count === 0 } });
    revalidatePath("/business/products");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function ensureWarehouse(): Promise<ActionResult> {
  try {
    const { organizationId } = await requireTenant("inventory:write");
    await db.$transaction((tx) => ensureDefaultWarehouse(tx, organizationId));
    revalidatePath("/business/products");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function transferStock(input: unknown): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("inventory:write");
    const p = transferSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    const ref = `TRF-${Date.now().toString(36).toUpperCase()}`;
    await db.$transaction(async (tx) => {
      const [product, from, to] = await Promise.all([
        tx.product.findFirst({ where: { id: d.productId, organizationId, deletedAt: null }, select: { id: true, name: true, trackStock: true } }),
        tx.warehouse.findFirst({ where: { id: d.fromWarehouseId, organizationId }, select: { id: true, name: true } }),
        tx.warehouse.findFirst({ where: { id: d.toWarehouseId, organizationId }, select: { id: true, name: true } }),
      ]);
      if (!product) throw new UserError("Product not found");
      if (!product.trackStock) throw new UserError(`${product.name} isn't stock-tracked.`);
      if (!from || !to) throw new UserError("Warehouse not found");
      const note = d.note || `${from.name} → ${to.name}`;
      // Remove first so insufficient stock fails before anything is added.
      await applyStockMovement(tx, { organizationId, productId: product.id, warehouseId: from.id, delta: -d.quantity, type: "TRANSFER_OUT", reference: ref, note, userId: user.id }, product.name);
      await applyStockMovement(tx, { organizationId, productId: product.id, warehouseId: to.id, delta: d.quantity, type: "TRANSFER_IN", reference: ref, note, userId: user.id }, product.name);
      await tx.auditLog.create({ data: { organizationId, userId: user.id, action: "stock.transferred", entity: "Product", entityId: product.id, metadata: { quantity: d.quantity, from: from.name, to: to.name } } });
    });
    revalidatePath("/business/products");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

/** Physical count: sets each product's stock in a warehouse to the counted quantity via adjustment movements. */
export async function applyStocktake(input: unknown): Promise<ActionResult<{ adjusted: number }>> {
  try {
    const { user, organizationId } = await requireTenant("inventory:write");
    const p = stocktakeSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    const counts = [...new Map(d.counts.map((c) => [c.productId, c.counted])).entries()].map(([productId, counted]) => ({ productId, counted }));
    const ids = counts.map((c) => c.productId);
    const adjusted = await db.$transaction(async (tx) => {
      const warehouse = await tx.warehouse.findFirst({ where: { id: d.warehouseId, organizationId }, select: { id: true, name: true } });
      if (!warehouse) throw new UserError("Warehouse not found");
      const products = await tx.product.findMany({ where: { id: { in: ids }, organizationId, deletedAt: null }, select: { id: true, name: true, trackStock: true } });
      if (products.length !== ids.length) throw new UserError("One or more products are unavailable.");
      const untracked = products.find((pr) => !pr.trackStock);
      if (untracked) throw new UserError(`${untracked.name} isn't stock-tracked.`);
      const stocks = await tx.stock.findMany({ where: { organizationId, warehouseId: warehouse.id, productId: { in: ids } }, select: { productId: true, quantity: true } });
      const current = new Map(stocks.map((s) => [s.productId, s.quantity]));
      let n = 0;
      const note = d.note || `Stocktake ${warehouse.name}`;
      for (const c of counts) {
        const product = products.find((pr) => pr.id === c.productId)!;
        const delta = c.counted - (current.get(c.productId) ?? 0);
        if (delta === 0) continue;
        await applyStockMovement(tx, { organizationId, productId: c.productId, warehouseId: warehouse.id, delta, type: "ADJUSTMENT", note, userId: user.id }, product.name);
        n++;
      }
      if (n > 0) {
        await tx.auditLog.create({ data: { organizationId, userId: user.id, action: "stock.stocktake", entity: "Warehouse", entityId: warehouse.id, metadata: { adjusted: n } } });
      }
      return n;
    });
    revalidatePath("/business/products");
    revalidatePath("/business/stocktake");
    return { ok: true, adjusted };
  } catch (err) {
    return fail(err);
  }
}
