"use server";

import { revalidatePath } from "next/cache";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { applyStockMovement, computeSaleTotals, nextNumber } from "@/lib/services/inventory";
import { checkLowStock } from "@/lib/services/notifications";
import { isSubscriptionUsable } from "@/lib/services/limits";
import { fail, firstIssue, UserError, type ActionResult } from "@/lib/actions";
import { saleSchema, returnSchema } from "@/lib/validation/business";

export async function createSale(input: unknown): Promise<ActionResult<{ number: string; change: string }>> {
  try {
    const { user, organizationId } = await requireTenant("pos:use");
    const p = saleSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;

    const sub = await db.subscription.findUnique({ where: { organizationId }, select: { status: true, trialEndsAt: true } });
    if (!sub || !isSubscriptionUsable(sub.status, sub.trialEndsAt)) return { ok: false, error: "Your subscription has expired. Upgrade to keep selling." };

    const ids = [...new Set(d.items.map((i) => i.productId))];
    const [warehouse, products, customer] = await Promise.all([
      db.warehouse.findFirst({ where: { id: d.warehouseId, organizationId }, select: { id: true } }),
      db.product.findMany({ where: { organizationId, id: { in: ids }, deletedAt: null, isActive: true } }),
      d.customerId ? db.customer.findFirst({ where: { id: d.customerId, organizationId, deletedAt: null } }) : null,
    ]);
    if (!warehouse) return { ok: false, error: "Warehouse not found" };
    if (products.length !== ids.length) return { ok: false, error: "One or more products are unavailable." };
    if (d.customerId && !customer) return { ok: false, error: "Customer not found" };
    const byId = new Map(products.map((x) => [x.id, x]));

    // Prices always come from the database, never from the client.
    const lines = d.items.map((i) => {
      const prod = byId.get(i.productId)!;
      const gross = prod.sellingPrice.times(i.quantity);
      if (new Prisma.Decimal(i.discount).gt(gross)) throw new UserError(`Discount on ${prod.name} exceeds its line total.`);
      return { prod, quantity: i.quantity, discount: new Prisma.Decimal(i.discount) };
    });
    const { subtotal: exactSubtotal, total: exactTotal } = computeSaleTotals(lines.map((l) => ({ unitPrice: l.prod.sellingPrice, quantity: l.quantity, discount: l.discount })), d.discount);
    if (exactTotal.lt(0)) return { ok: false, error: "Discount exceeds the sale total." };

    const isCredit = d.payment.method === "CREDIT";
    const tendered = isCredit ? new Prisma.Decimal(0) : new Prisma.Decimal(d.payment.amount).toDecimalPlaces(2);
    const paid = Prisma.Decimal.min(tendered, exactTotal);
    const change = tendered.minus(paid);
    const balance = exactTotal.minus(paid);

    if (balance.gt(0)) {
      if (!customer) return { ok: false, error: "Select a customer to sell on credit or part-payment." };
      const owedAgg = await db.sale.aggregate({
        where: { organizationId, customerId: customer.id, status: { in: ["COMPLETED", "PARTIALLY_REFUNDED"] } },
        _sum: { total: true, amountPaid: true },
      });
      const owed = (owedAgg._sum.total ?? new Prisma.Decimal(0)).minus(owedAgg._sum.amountPaid ?? new Prisma.Decimal(0));
      if (owed.plus(balance).gt(customer.creditLimit)) return { ok: false, error: "This sale exceeds the customer's credit limit." };
    }

    const customerId = customer?.id ?? null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const number = await db.$transaction(async (tx) => {
          const count = await tx.sale.count({ where: { organizationId } });
          const num = nextNumber("INV", count, attempt);
          const sale = await tx.sale.create({
            data: {
              organizationId, number: num, customerId, warehouseId: warehouse.id, subtotal: exactSubtotal, discount: new Prisma.Decimal(d.discount),
              total: exactTotal, amountPaid: paid, soldById: user.id,
              items: { create: lines.map((l) => ({ organizationId, productId: l.prod.id, quantity: l.quantity, unitPrice: l.prod.sellingPrice, unitCost: l.prod.purchasePrice, discount: l.discount })) },
            },
          });
          if (paid.gt(0)) {
            await tx.salePayment.create({ data: { organizationId, saleId: sale.id, method: d.payment.method, amount: paid, reference: d.payment.reference || null } });
          }
          for (const l of lines) {
            if (!l.prod.trackStock) continue;
            await applyStockMovement(tx, { organizationId, productId: l.prod.id, warehouseId: warehouse.id, delta: -l.quantity, type: "SALE", unitCost: l.prod.purchasePrice, reference: num, userId: user.id }, l.prod.name);
          }
          await tx.auditLog.create({ data: { organizationId, userId: user.id, action: "sale.created", entity: "Sale", entityId: sale.id } });
          return num;
        });
        revalidatePath("/business/sales");
        revalidatePath("/business/pos");
        revalidatePath("/dashboard");
        await checkLowStock(organizationId, ids);
        return { ok: true, number, change: change.toString() };
      } catch (err) {
        const clash = err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
        if (!clash || attempt === 2) throw err;
      }
    }
    return { ok: false, error: "Could not generate an invoice number. Try again." };
  } catch (err) {
    return fail(err);
  }
}

export async function voidSale(id: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("sales:write");
    await db.$transaction(async (tx) => {
      const sale = await tx.sale.findFirst({ where: { id, organizationId }, include: { items: { include: { product: { select: { name: true, trackStock: true } } } } } });
      if (!sale) throw new UserError("Sale not found");
      if (sale.status === "VOIDED" || sale.status === "REFUNDED") throw new UserError("This sale is already voided.");
      // Claim the sale first so concurrent voids can't restock twice.
      const claimed = await tx.sale.updateMany({ where: { id, organizationId, status: sale.status }, data: { status: "VOIDED", amountPaid: 0 } });
      if (claimed.count === 0) throw new UserError("This sale was just changed. Refresh and try again.");
      for (const it of sale.items) {
        const qty = it.quantity - it.returnedQty;
        if (it.product.trackStock && qty > 0) {
          await applyStockMovement(tx, { organizationId, productId: it.productId, warehouseId: sale.warehouseId, delta: qty, type: "RETURN", reference: sale.number, note: "Sale voided", userId: user.id }, it.product.name);
        }
      }
      if (sale.amountPaid.gt(0)) {
        await tx.salePayment.create({ data: { organizationId, saleId: sale.id, method: "OTHER", amount: sale.amountPaid.negated(), reference: "Void refund" } });
      }
      await tx.auditLog.create({ data: { organizationId, userId: user.id, action: "sale.voided", entity: "Sale", entityId: id } });
    });
    revalidatePath("/business/sales");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

/** Returns part or all of a completed sale: restocks items, refunds money and reduces the sale total. */
export async function returnSaleItems(input: unknown): Promise<ActionResult<{ refund: string }>> {
  try {
    const { user, organizationId } = await requireTenant("sales:write");
    const p = returnSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;

    const requested = new Map<string, number>();
    for (const r of d.items) requested.set(r.saleItemId, (requested.get(r.saleItemId) ?? 0) + r.quantity);
    const result = await db.$transaction(async (tx) => {
      const sale = await tx.sale.findFirst({ where: { id: d.saleId, organizationId }, include: { items: { include: { product: { select: { name: true, trackStock: true } } } } } });
      if (!sale) throw new UserError("Sale not found");
      if (sale.status === "VOIDED") throw new UserError("This sale was voided.");

      // Refund value = share of each line's net (price*qty - line discount), minus the sale discount's proportional share.
      let refund = new Prisma.Decimal(0);
      const returns = [...requested.entries()].map(([saleItemId, quantity]) => {
        const it = sale.items.find((i) => i.id === saleItemId);
        if (!it) throw new UserError("One of the items doesn't belong to this sale.");
        const remaining = it.quantity - it.returnedQty;
        if (quantity > remaining) throw new UserError(`Only ${remaining} of ${it.product.name} can still be returned.`);
        const lineNet = it.unitPrice.times(it.quantity).minus(it.discount);
        refund = refund.plus(lineNet.times(quantity).div(it.quantity));
        return { it, quantity };
      });
      if (sale.subtotal.gt(0) && refund.gt(0)) {
        refund = refund.minus(sale.discount.times(refund).div(sale.subtotal));
      }
      refund = Prisma.Decimal.min(refund.toDecimalPlaces(2), sale.total);
      if (refund.lte(0)) throw new UserError("Nothing to refund.");

      const cashRefund = Prisma.Decimal.min(refund, sale.amountPaid);
      for (const { it, quantity } of returns) {
        await tx.saleItem.update({ where: { id: it.id }, data: { returnedQty: { increment: quantity } } });
        if (it.product.trackStock) {
          await applyStockMovement(tx, { organizationId, productId: it.productId, warehouseId: sale.warehouseId, delta: quantity, type: "RETURN", reference: sale.number, note: "Customer return", userId: user.id }, it.product.name);
        }
      }
      const allReturned = sale.items.every((i) => {
        const r = returns.find((x) => x.it.id === i.id);
        return i.returnedQty + (r?.quantity ?? 0) >= i.quantity;
      });
      await tx.sale.update({
        where: { id: sale.id },
        data: {
          total: sale.total.minus(refund),
          amountPaid: sale.amountPaid.minus(cashRefund),
          status: allReturned ? "REFUNDED" : "PARTIALLY_REFUNDED",
        },
      });
      if (cashRefund.gt(0)) {
        await tx.salePayment.create({ data: { organizationId, saleId: sale.id, method: d.method, amount: cashRefund.negated(), reference: d.reference ? `Return: ${d.reference}` : `Return ${sale.number}` } });
      }
      await tx.auditLog.create({ data: { organizationId, userId: user.id, action: "sale.returned", entity: "Sale", entityId: sale.id, metadata: { refund: refund.toString() } } });
      return refund;
    });

    revalidatePath("/business/sales");
    revalidatePath(`/business/sales/${d.saleId}`);
    revalidatePath("/business/finance");
    revalidatePath("/dashboard");
    return { ok: true, refund: result.toString() };
  } catch (err) {
    return fail(err);
  }
}
