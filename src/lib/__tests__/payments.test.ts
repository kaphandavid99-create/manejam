import { afterEach, describe, expect, it, vi } from "vitest";
import { computePeriodEnd, getProvider } from "@/lib/payments";

describe("computePeriodEnd", () => {
  const now = new Date("2025-01-31T00:00:00Z");
  it("starts from now when there is no current period", () => {
    expect(computePeriodEnd(now, null, "MONTHLY").getTime()).toBeGreaterThan(now.getTime());
  });
  it("extends from a future period end", () => {
    const future = new Date("2025-06-01T00:00:00Z");
    const end = computePeriodEnd(now, future, "YEARLY");
    expect(end.getUTCFullYear()).toBe(2026);
  });
  it("ignores a period end in the past", () => {
    const past = new Date("2024-01-01T00:00:00Z");
    expect(computePeriodEnd(now, past, "YEARLY").getUTCFullYear()).toBe(2026);
  });
});

describe("providers", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("reports unimplemented providers as not configured", () => {
    expect(getProvider("ORANGE_MONEY")?.isConfigured()).toBe(false);
    expect(getProvider("CARD")?.isConfigured()).toBe(false);
  });
  it("bank transfer depends on its env var", () => {
    vi.stubEnv("BANK_TRANSFER_DETAILS", "");
    expect(getProvider("BANK_TRANSFER")?.isConfigured()).toBe(false);
    vi.stubEnv("BANK_TRANSFER_DETAILS", "IBAN 123");
    expect(getProvider("BANK_TRANSFER")?.isConfigured()).toBe(true);
  });
});
