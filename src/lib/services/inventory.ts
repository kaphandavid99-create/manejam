import { Prisma } from "@/generated/prisma/client";
import type { StockMovementType } from "@/generated/prisma/enums";
import { UserError } from "@/lib/actions";

type Tx = Prisma.TransactionClient;

type Move = {
  organizationId: string;
  productId: string;
  warehouseId: string;
  /** Signed: positive adds stock, negative removes. */
  delta: number;
  type: StockMovementType;
  unitCost?: Prisma.Decimal | null;
  reference?: string | null;
  note?: string | null;
  userId?: string | null;
};

/** Applies a stock change and records the movement. Never lets stock go negative. */
export async function applyStockMovement(tx: Tx, m: Move, productName = "product") {
  if (m.delta > 0) {
    await tx.stock.upsert({
      where: { productId_warehouseId: { productId: m.productId, warehouseId: m.warehouseId } },
      create: { organizationId: m.organizationId, productId: m.productId, warehouseId: m.warehouseId, quantity: m.delta },
      update: { quantity: { increment: m.delta } },
    });
  } else if (m.delta < 0) {
    const res = await tx.stock.updateMany({
      where: { organizationId: m.organizationId, productId: m.productId, warehouseId: m.warehouseId, quantity: { gte: -m.delta } },
      data: { quantity: { decrement: -m.delta } },
    });
    if (res.count === 0) throw new UserError(`Insufficient stock for ${productName}.`);
  }
  await tx.stockMovement.create({
    data: {
      organizationId: m.organizationId, productId: m.productId, warehouseId: m.warehouseId, type: m.type, quantity: m.delta,
      unitCost: m.unitCost ?? null, reference: m.reference ?? null, note: m.note ?? null, createdById: m.userId ?? null,
    },
  });
}

export async function ensureDefaultWarehouse(tx: Tx, organizationId: string) {
  const existing = await tx.warehouse.findFirst({ where: { organizationId }, orderBy: [{ isDefault: "desc" }, { name: "asc" }] });
  if (existing) return existing;
  return tx.warehouse.create({ data: { organizationId, name: "Main warehouse", isDefault: true } });
}

export type LineInput = { unitPrice: Prisma.Decimal | number | string; quantity: number; discount: Prisma.Decimal | number | string };

/** Sale totals in minor-unit-safe Decimal math. Line discounts are per line (not per unit). */
export function computeSaleTotals(lines: LineInput[], saleDiscount: number) {
  const subtotal = lines.reduce(
    (sum, l) => sum.plus(new Prisma.Decimal(l.unitPrice).times(l.quantity).minus(l.discount)),
    new Prisma.Decimal(0),
  );
  const total = subtotal.minus(saleDiscount);
  return { subtotal, total };
}

export function nextNumber(prefix: string, count: number, attempt = 0) {
  return `${prefix}-${new Date().getFullYear()}-${String(count + 1 + attempt).padStart(6, "0")}`;
}
