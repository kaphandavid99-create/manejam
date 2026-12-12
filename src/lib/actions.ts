import { ForbiddenError } from "@/lib/auth/session";
import { LimitError } from "@/lib/services/limits";
import { ProviderError, ProviderNotConfiguredError } from "@/lib/payments/types";
import { Prisma } from "@/generated/prisma/client";

export type ActionResult<T = undefined> = ({ ok: true } & (T extends undefined ? object : T)) | { ok: false; error: string };

export class UserError extends Error {}

export function fail(err: unknown): { ok: false; error: string } {
  if (err instanceof ForbiddenError || err instanceof LimitError || err instanceof UserError || err instanceof ProviderError || err instanceof ProviderNotConfiguredError) return { ok: false, error: err.message };
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return { ok: false, error: "That record already exists." };
  console.error(err);
  return { ok: false, error: "Something went wrong. Please try again." };
}

export function firstIssue(error: { issues: { message: string }[] }) {
  return error.issues[0]?.message ?? "Invalid input";
}

/** Parses a YYYY-MM-DD string to UTC midnight so DATE columns are timezone-stable. */
export function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

/** Today's calendar date in the given IANA timezone, as UTC midnight. */
export function todayInZone(timeZone: string, now = new Date()): Date {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return parseDateOnly(ymd);
}
