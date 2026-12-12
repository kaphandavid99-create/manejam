import { z } from "zod";
import { MODULES } from "@/lib/modules";

export const ROLES = [
  "OWNER", "ADMIN", "MANAGER", "ACCOUNTANT", "TEACHER", "STUDENT", "PARENT",
  "EMPLOYEE", "HR_MANAGER", "INVENTORY_MANAGER", "SALES_MANAGER",
] as const;

/** OWNER is never assignable through invitations or role changes. */
export const ASSIGNABLE_ROLES = ROLES.filter((r) => r !== "OWNER");

export const inviteSchema = z.object({
  email: z.email("Enter a valid email").transform((v) => v.toLowerCase()),
  role: z.enum(ASSIGNABLE_ROLES as [string, ...string[]]),
});

export const orgSettingsSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.union([z.literal(""), z.email()]).optional(),
  phone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(200).optional(),
  city: z.string().trim().max(80).optional(),
  country: z.string().trim().length(2),
  currency: z.string().trim().length(3),
  timezone: z.string().trim().min(3).max(60).refine((tz) => {
    try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; }
  }, "Unknown timezone"),
  dateFormat: z.enum(["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]),
  modules: z.array(z.enum(MODULES.map((m) => m.key) as [string, ...string[]])).min(1, "Keep at least one module"),
  signatories: z
    .array(z.object({ title: z.string().trim().max(40), name: z.string().trim().max(80) }))
    .max(4)
    .optional(),
});
