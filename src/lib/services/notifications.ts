import { db } from "@/lib/db";
import { ROLE_PERMISSIONS, type Permission } from "@/lib/permissions";

type Payload = { title: string; body?: string; href?: string };

/** Notifies active members of the org whose role holds the permission. Skips users who already have the same unread notification. */
export async function notifyPermission(organizationId: string, permission: Permission, payload: Payload, excludeUserId?: string) {
  try {
    const roles = Object.entries(ROLE_PERMISSIONS).filter(([, perms]) => perms.includes(permission)).map(([r]) => r) as never[];
    const members = await db.organizationMember.findMany({ where: { organizationId, isActive: true, role: { in: roles } }, select: { userId: true } });
    await notifyUsers(organizationId, members.map((m) => m.userId).filter((id) => id !== excludeUserId), payload);
  } catch (err) {
    console.error("notifyPermission failed", err);
  }
}

export async function notifyUsers(organizationId: string, userIds: string[], payload: Payload) {
  try {
    if (userIds.length === 0) return;
    const existing = await db.notification.findMany({
      where: { organizationId, userId: { in: userIds }, readAt: null, title: payload.title, body: payload.body ?? null },
      select: { userId: true },
    });
    const skip = new Set(existing.map((e) => e.userId));
    const data = userIds.filter((id) => !skip.has(id)).map((userId) => ({ organizationId, userId, title: payload.title, body: payload.body ?? null, href: payload.href ?? null }));
    if (data.length) await db.notification.createMany({ data });
  } catch (err) {
    console.error("notifyUsers failed", err);
  }
}

/** Notifies managers about tracked products that are at or below their minimum stock. */
export async function checkLowStock(organizationId: string, productIds: string[]) {
  try {
    const [products, stock] = await Promise.all([
      db.product.findMany({ where: { organizationId, id: { in: productIds }, trackStock: true, deletedAt: null }, select: { id: true, name: true, minStock: true } }),
      db.stock.groupBy({ by: ["productId"], where: { organizationId, productId: { in: productIds } }, _sum: { quantity: true } }),
    ]);
    const qty = new Map(stock.map((s) => [s.productId, s._sum.quantity ?? 0]));
    for (const p of products) {
      const left = qty.get(p.id) ?? 0;
      if (p.minStock > 0 && left <= p.minStock) {
        await notifyPermission(organizationId, "inventory:write", { title: `Low stock: ${p.name}`, body: `${left} left (minimum ${p.minStock}).`, href: "/business/products?low=1" });
      }
    }
  } catch (err) {
    console.error("checkLowStock failed", err);
  }
}
