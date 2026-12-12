import { db } from "@/lib/db";
import { DEFAULT_PLANS } from "@/lib/plans";
import { SiteFooter, SiteHeader } from "@/components/marketing/site-chrome";
import { Faq, Features, FinalCta, Hero, HowItWorks, Pricing, type PricingPlan } from "@/components/marketing/sections";

export const revalidate = 3600;

async function loadPlans(): Promise<PricingPlan[]> {
  try {
    const rows = await db.subscriptionPlan.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } });
    if (rows.length > 0) {
      return rows.map((p) => ({
        code: p.code, name: p.name, description: p.description, currency: p.currency,
        priceMonthly: Number(p.priceMonthly.toString()),
        features: Array.isArray(p.features) ? (p.features as string[]) : [],
      }));
    }
  } catch {
    // Database not reachable yet (e.g. first run): fall back to the seed defaults.
  }
  return DEFAULT_PLANS.map((p) => ({
    code: p.code, name: p.name, description: p.description, currency: "XAF",
    priceMonthly: p.priceMonthly, features: [...p.features],
  }));
}

export default async function LandingPage() {
  const plans = await loadPlans();
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <Hero />
        <Features />
        <HowItWorks />
        <Pricing plans={plans} />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
