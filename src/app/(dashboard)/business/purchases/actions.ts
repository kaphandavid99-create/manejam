"use server";

import { revalidatePath } from "next/cache";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { logAudit } from "@/lib/services/audit";
import { applyStockMovement, nextNumber } from "@/lib/services/inventory";
import { fail, firstIssue, UserError, type ActionResult } from "@/lib/actions";
import { partySchema, purchaseSchema, purchasePaymentSchema } from "@/lib/validation/business";

export async function createSupplier(input: unknown): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("suppliers:manage");
    const p = partySchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    const s = await db.supplier.create({ data: { organizationId, name: d.name, email: d.email || null, phone: d.phone || null, address: d.address || null } });
    await logAudit({ organizationId, userId: user.id, action: "supplier.created", entity: "Supplier", entityId: s.id });
    revalidatePath("/business/purchases");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteSupplier(id: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("suppliers:manage");
    const res = await db.supplier.updateMany({ where: { id, organizationId, deletedAt: null }, data: { deletedAt: new Date() } });
    if (res.count === 0) return { ok: false, error: "Supplier not found" };
    await logAudit({ organizationId, userId: user.id, action: "supplier.deleted", entity: "Supplier", entityId: id });
    revalidatePath("/business/purchases");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function createPurchase(input: unknown): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("purchases:write");
    const p = purchaseSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    const ids = [...new Set(d.items.map((i) => i.productId))];
    const [supplier, warehouse, products] = await Promise.all([
      db.supplier.findFirst({ where: { id: d.supplierId, organizationId, deletedAt: null }, select: { id: true } }),
      db.warehouse.findFirst({ where: { id: d.warehouseId, organizationId }, select: { id: true } }),
      db.product.count({ where: { id: { in: ids }, organizationId, deletedAt: null } }),
    ]);
    if (!supplier) return { ok: false, error: "Supplier not found" };
    if (!warehouse) return { ok: false, error: "Warehouse not found" };
    if (products !== ids.length) return { ok: false, error: "One or more products are unavailable." };
    const total = d.items.reduce((s, i) => s.plus(new Prisma.Decimal(i.unitCost).times(i.quantity)), new Prisma.Decimal(0));

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const count = await db.purchase.count({ where: { organizationId } });
        const purchase = await db.purchase.create({
          data: {
            organizationId, supplierId: supplier.id, warehouseId: warehouse.id, number: nextNumber("PO", count, attempt),
            status: "ORDERED", total, note: d.note || null,
            items: { create: d.items.map((i) => ({ organizationId, productId: i.productId, quantity: i.quantity, unitCost: new Prisma.Decimal(i.unitCost) })) },
          },
        });
        await logAudit({ organizationId, userId: user.id, action: "purchase.created", entity: "Purchase", entityId: purchase.id });
        revalidatePath("/business/purchases");
        return { ok: true };
      } catch (err) {
        const clash = err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
        if (!clash || attempt === 2) throw err;
      }
    }
    return { ok: false, error: "Could not generate a purchase number. Try again." };
  } catch (err) {
    return fail(err);
  }
}

export async function receivePurchase(id: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("purchases:write");
    await db.$transaction(async (tx) => {
      const po = await tx.purchase.findFirst({ where: { id, organizationId }, include: { items: { include: { product: { select: { name: true, trackStock: true } } } } } });
      if (!po) throw new UserError("Purchase not found");
      // Claim first so a double click can't add stock twice.
      const claimed = await tx.purchase.updateMany({ where: { id, organizationId, status: { in: ["ORDERED", "DRAFT"] } }, data: { status: "RECEIVED", receivedAt: new Date() } });
      if (claimed.count === 0) throw new UserError("Only open purchases can be received.");
      for (const it of po.items) {
        if (it.product.trackStock) {
          await applyStockMovement(tx, { organizationId, productId: it.productId, warehouseId: po.warehouseId, delta: it.quantity, type: "PURCHASE", unitCost: it.unitCost, reference: po.number, userId: user.id }, it.product.name);
        }
        await tx.product.update({ where: { id: it.productId }, data: { purchasePrice: it.unitCost } });
      }
      await tx.auditLog.create({ data: { organizationId, userId: user.id, action: "purchase.received", entity: "Purchase", entityId: id } });
    });
    revalidatePath("/business/purchases");
    revalidatePath("/business/products");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function cancelPurchase(id: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("purchases:write");
    const res = await db.purchase.updateMany({ where: { id, organizationId, status: { in: ["ORDERED", "DRAFT"] } }, data: { status: "CANCELED" } });
    if (res.count === 0) return { ok: false, error: "Only open purchases can be canceled." };
    await logAudit({ organizationId, userId: user.id, action: "purchase.canceled", entity: "Purchase", entityId: id });
    revalidatePath("/business/purchases");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function payPurchase(input: unknown): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("purchases:write");
    const p = purchasePaymentSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const amount = new Prisma.Decimal(p.data.amount).toDecimalPlaces(2);
    await db.$transaction(async (tx) => {
      const po = await tx.purchase.findFirst({ where: { id: p.data.purchaseId, organizationId } });
      if (!po) throw new UserError("Purchase not found");
      if (po.status === "CANCELED") throw new UserError("This purchase was canceled.");
      if (po.amountPaid.plus(amount).gt(po.total)) throw new UserError("Payment exceeds the amount owed.");
      await tx.purchase.update({ where: { id: po.id }, data: { amountPaid: { increment: amount } } });
      await tx.auditLog.create({ data: { organizationId, userId: user.id, action: "purchase.paid", entity: "Purchase", entityId: po.id, metadata: { amount: amount.toString() } } });
    });
    revalidatePath("/business/purchases");
    revalidatePath("/business/finance");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}
