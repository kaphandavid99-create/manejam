export type Money = string | number | { toString(): string };

export function formatMoney(value: Money, currency = "XAF", locale = "en"): string {
  const amount = Number(value.toString());
  return new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: currency === "XAF" ? 0 : 2 }).format(amount);
}

/** DD/MM/YYYY and friends, in the organization's timezone. */
export function formatDate(date: Date | string, timeZone = "Africa/Douala", format = "DD/MM/YYYY"): string {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, day: "2-digit", month: "2-digit", year: "numeric" })
    .formatToParts(new Date(date))
    .reduce<Record<string, string>>((acc, p) => ({ ...acc, [p.type]: p.value }), {});
  return format.replace("DD", parts.day).replace("MM", parts.month).replace("YYYY", parts.year);
}

export function daysUntil(date: Date, now: number = Date.now()): number {
  return Math.max(0, Math.ceil((date.getTime() - now) / 86_400_000));
}

const DAY_MS = 86_400_000;

/** The instant `n` days before now. */
export function daysAgo(n: number): Date {
  return new Date(Date.now() - n * DAY_MS);
}

/** The instant `n` days after now. */
export function daysFromNow(n: number): Date {
  return new Date(Date.now() + n * DAY_MS);
}

/** `n` consecutive days ending today, oldest first. */
export function lastNDays(n: number): Date[] {
  const now = Date.now();
  return Array.from({ length: n }, (_, i) => new Date(now - (n - 1 - i) * DAY_MS));
}

/** First day of the current month (server-local time). */
export function startOfCurrentMonth(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

/** Midnight today (server-local time). */
export function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function slugify(input: string): string {
  return input.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
}
