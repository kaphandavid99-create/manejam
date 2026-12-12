import { config } from "dotenv";

config({ path: ".env.local" });
config();
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../src/generated/prisma/client";
import { DEFAULT_PLANS } from "../src/lib/plans";
import { PERMISSIONS } from "../src/lib/permissions";

const db = new PrismaClient({ adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL! }) });

async function main() {
  for (const p of DEFAULT_PLANS) {
    const data = {
      name: p.name, description: p.description, priceMonthly: p.priceMonthly, priceYearly: p.priceYearly,
      trialDays: p.trialDays, maxUsers: p.maxUsers, maxStudents: p.maxStudents, maxProducts: p.maxProducts,
      maxStorageMb: p.maxStorageMb, maxWarehouses: p.maxWarehouses, features: [...p.features], sortOrder: p.sortOrder,
    };
    await db.subscriptionPlan.upsert({ where: { code: p.code }, update: data, create: { code: p.code, ...data } });
  }
  for (const key of PERMISSIONS) {
    await db.permission.upsert({ where: { key }, update: {}, create: { key } });
  }
  console.log(`Seeded ${DEFAULT_PLANS.length} plans and ${PERMISSIONS.length} permissions.`);
}

main().finally(() => db.$disconnect());
