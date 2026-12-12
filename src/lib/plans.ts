/** Seed values for SubscriptionPlan. The database is the source of truth at runtime. */
export const DEFAULT_PLANS = [
  {
    code: "STARTER", name: "Starter", description: "For small schools and shops getting organised.",
    priceMonthly: 15000, priceYearly: 150000, trialDays: 14,
    maxUsers: 5, maxStudents: 150, maxProducts: 200, maxStorageMb: 500, maxWarehouses: 1,
    features: ["Core school & business modules", "Basic reports", "Email support"], sortOrder: 1,
  },
  {
    code: "PRO", name: "Pro", description: "Advanced reporting for growing organizations.",
    priceMonthly: 35000, priceYearly: 350000, trialDays: 14,
    maxUsers: 25, maxStudents: 1000, maxProducts: 2000, maxStorageMb: 5000, maxWarehouses: 3,
    features: ["Everything in Starter", "Advanced reports & exports", "Parent portal", "More storage"], sortOrder: 2,
  },
  {
    code: "BUSINESS", name: "Business", description: "Higher limits and multiple locations.",
    priceMonthly: 75000, priceYearly: 750000, trialDays: 14,
    maxUsers: 100, maxStudents: 5000, maxProducts: 20000, maxStorageMb: 25000, maxWarehouses: 10,
    features: ["Everything in Pro", "Multiple locations", "Integrations", "Priority email support"], sortOrder: 3,
  },
  {
    code: "ENTERPRISE", name: "Enterprise", description: "Custom limits, branches and priority support.",
    priceMonthly: 0, priceYearly: 0, trialDays: 30,
    maxUsers: null, maxStudents: null, maxProducts: null, maxStorageMb: null, maxWarehouses: null,
    features: ["Custom limits", "Advanced permissions", "Multiple branches", "Dedicated support"], sortOrder: 4,
  },
] as const;
