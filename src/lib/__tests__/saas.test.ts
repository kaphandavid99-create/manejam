import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));

import { isSubscriptionUsable, isWithinLimit } from "@/lib/services/limits";
import { rateLimit } from "@/lib/services/rate-limit";
import { inviteSchema } from "@/lib/validation/settings";

describe("plan limits", () => {
  it("treats null as unlimited and enforces caps", () => {
    expect(isWithinLimit(null, 1000)).toBe(true);
    expect(isWithinLimit(5, 4)).toBe(true);
    expect(isWithinLimit(5, 5)).toBe(false);
  });
  it("checks subscription usability", () => {
    const now = Date.now();
    expect(isSubscriptionUsable("ACTIVE", null, now)).toBe(true);
    expect(isSubscriptionUsable("TRIALING", new Date(now + 1000), now)).toBe(true);
    expect(isSubscriptionUsable("TRIALING", new Date(now - 1000), now)).toBe(false);
    expect(isSubscriptionUsable("CANCELED", null, now)).toBe(false);
  });
});

describe("rateLimit", () => {
  it("blocks after the limit and resets after the window", () => {
    const k = "t-" + Math.random();
    expect(rateLimit(k, 2, 1000, 0)).toBe(true);
    expect(rateLimit(k, 2, 1000, 1)).toBe(true);
    expect(rateLimit(k, 2, 1000, 2)).toBe(false);
    expect(rateLimit(k, 2, 1000, 1500)).toBe(true);
  });
});

describe("inviteSchema", () => {
  it("rejects OWNER and bad emails", () => {
    expect(inviteSchema.safeParse({ email: "a@b.co", role: "OWNER" }).success).toBe(false);
    expect(inviteSchema.safeParse({ email: "nope", role: "EMPLOYEE" }).success).toBe(false);
    expect(inviteSchema.safeParse({ email: "a@b.co", role: "EMPLOYEE" }).success).toBe(true);
  });
});
