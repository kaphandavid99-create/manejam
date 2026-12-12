import { describe, expect, it } from "vitest";
import { roleHasPermission, ROLE_PERMISSIONS } from "@/lib/permissions";
import { NAV_ITEMS, visibleNavItems } from "@/lib/navigation";
import { onboardingSchema } from "@/lib/validation/onboarding";
import { formatDate, formatMoney, slugify } from "@/lib/utilities/format";

describe("permissions", () => {
  it("restricts roles to their modules", () => {
    expect(roleHasPermission("TEACHER", "attendance:write")).toBe(true);
    expect(roleHasPermission("TEACHER", "payroll:read")).toBe(false);
    expect(roleHasPermission("ACCOUNTANT", "fees:write")).toBe(true);
    expect(roleHasPermission("ACCOUNTANT", "products:write")).toBe(false);
    expect(roleHasPermission("INVENTORY_MANAGER", "inventory:write")).toBe(true);
    expect(roleHasPermission("EMPLOYEE", "leave:request")).toBe(true);
    expect(roleHasPermission("EMPLOYEE", "students:read")).toBe(false);
  });

  it("only the owner manages billing", () => {
    const withBilling = Object.entries(ROLE_PERMISSIONS).filter(([, p]) => p.includes("billing:manage"));
    expect(withBilling.map(([r]) => r)).toEqual(["OWNER"]);
  });
});

describe("navigation", () => {
  const nav = (type: "SCHOOL" | "BUSINESS" | "HYBRID", role: Parameters<typeof roleHasPermission>[0], modules: string[]) =>
    visibleNavItems(NAV_ITEMS, type, modules, (p) => roleHasPermission(role, p)).map((i) => i.label);

  it("hides business modules for schools and school modules for businesses", () => {
    const school = nav("SCHOOL", "OWNER", ["students", "inventory"]);
    expect(school).toContain("Students");
    expect(school).not.toContain("Products");
    const business = nav("BUSINESS", "OWNER", ["students", "inventory"]);
    expect(business).toContain("Products");
    expect(business).not.toContain("Students");
  });

  it("hides disabled modules and items without permission", () => {
    expect(nav("HYBRID", "OWNER", ["students"])).not.toContain("Teachers");
    expect(nav("SCHOOL", "TEACHER", ["students", "fees"])).not.toContain("School fees");
  });
});

describe("onboarding validation", () => {
  const base = { name: "Bright Academy", type: "SCHOOL" as const, modules: ["students"] };
  it("applies Cameroon defaults", () => {
    const r = onboardingSchema.parse(base);
    expect([r.country, r.currency, r.timezone]).toEqual(["CM", "XAF", "Africa/Douala"]);
  });
  it("rejects unknown modules and empty selections", () => {
    expect(onboardingSchema.safeParse({ ...base, modules: ["nope"] }).success).toBe(false);
    expect(onboardingSchema.safeParse({ ...base, modules: [] }).success).toBe(false);
  });
});

describe("formatting", () => {
  it("formats dates as DD/MM/YYYY in the org timezone", () => {
    expect(formatDate("2026-03-05T12:00:00Z")).toBe("05/03/2026");
  });
  it("formats XAF without decimals", () => {
    expect(formatMoney(15000, "XAF")).toMatch(/15,000/);
    expect(formatMoney(15000, "XAF")).not.toMatch(/\./);
  });
  it("slugifies names", () => {
    expect(slugify("École Les Étoiles!")).toBe("ecole-les-etoiles");
  });
});
