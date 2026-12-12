import { z } from "zod";
import { MODULES } from "@/lib/modules";

const moduleKeys = MODULES.map((m) => m.key) as [string, ...string[]];

export const onboardingSchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters").max(80),
  type: z.enum(["SCHOOL", "BUSINESS", "HYBRID", "VOTING"]),
  email: z.union([z.literal(""), z.email("Enter a valid email")]).optional(),
  phone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(200).optional(),
  country: z.string().trim().length(2).default("CM"),
  currency: z.string().trim().length(3).default("XAF"),
  timezone: z.string().trim().min(3).default("Africa/Douala"),
  modules: z.array(z.enum(moduleKeys)).min(1, "Select at least one module"),
});

export type OnboardingInput = z.input<typeof onboardingSchema>;
