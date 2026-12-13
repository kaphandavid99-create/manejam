import { z } from "zod";

const optionalText = z.string().trim().max(2000).optional().or(z.literal(""));
const dateTimeStr = z.string().trim().min(1, "Required").refine((v) => !Number.isNaN(Date.parse(v)), "Use a valid date/time");

export const VOTING_EVENT_CATEGORIES = [
  "GENERAL", "ELECTION", "AWARD", "COMPETITION", "TALENT", "MUSIC", "SPORTS",
  "SCHOOL", "CHURCH", "COMMUNITY", "BUSINESS", "POLL",
] as const;

export const eventSchema = z
  .object({
    title: z.string().trim().min(3, "Title is required").max(140),
    description: optionalText,
    eventCategory: z.enum(VOTING_EVENT_CATEGORIES).default("GENERAL"),
    coverImageUrl: z.string().trim().url("Invalid image URL").max(1000).optional().or(z.literal("")),
    logoUrl: z.string().trim().url("Invalid image URL").max(1000).optional().or(z.literal("")),
    rules: optionalText,
    mode: z.enum(["FREE", "PAID"]).default("FREE"),
    access: z.enum(["PUBLIC", "INVITE_ONLY"]).default("PUBLIC"),
    resultsVisibility: z.enum(["LIVE", "AFTER_CLOSE", "HIDDEN"]).default("AFTER_CLOSE"),
    isSecretBallot: z.boolean().default(false),
    // Paid voting settings
    pricePerVote: z.coerce.number().min(0).max(100_000_000).optional(),
    currency: z.string().trim().length(3).optional().or(z.literal("")),
    minVotes: z.coerce.number().int().min(1).max(10000).default(1),
    maxVotes: z.coerce.number().int().min(1).max(100000).optional(),
    maxVotesPerVoter: z.coerce.number().int().min(1).max(1000).default(1),
    requireEmail: z.boolean().default(false),
    requirePhone: z.boolean().default(false),
    votingOpensAt: dateTimeStr.optional().or(z.literal("")),
    votingClosesAt: dateTimeStr.optional().or(z.literal("")),
  })
  .refine((v) => !v.votingOpensAt || !v.votingClosesAt || Date.parse(v.votingClosesAt) > Date.parse(v.votingOpensAt), {
    message: "Closing must be after opening",
    path: ["votingClosesAt"],
  })
  .refine((v) => v.mode !== "PAID" || (v.pricePerVote !== undefined && v.pricePerVote > 0), {
    message: "Paid voting requires a price per vote greater than zero",
    path: ["pricePerVote"],
  });

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  description: z.string().trim().max(500).optional().or(z.literal("")),
});

export const candidateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(140),
  tagline: z.string().trim().max(200).optional().or(z.literal("")),
  photoUrl: z.string().trim().url("Invalid image URL").max(1000).optional().or(z.literal("")),
  bio: optionalText,
  categoryId: z.string().optional().or(z.literal("")),
  isActive: z.boolean().default(true),
});

export const invitationSchema = z
  .object({
    emails: z.string().trim().min(3, "Enter at least one email").max(20000),
  })
  .transform((v) => ({
    emails: v.emails
      .split(/[\s,;]+/)
      .map((e) => e.trim().toLowerCase())
      .filter((e) => z.string().email().safeParse(e).success)
      .slice(0, 500),
  }))
  .refine((v) => v.emails.length > 0, { message: "No valid email addresses found" });

export const freeVoteSchema = z.object({
  eventSlug: z.string().trim().min(1).max(100),
  candidateId: z.string().trim().min(1),
  voterEmail: z.string().trim().email("Enter a valid email").max(200).optional().or(z.literal("")),
  voterPhone: z.string().trim().min(8, "Enter a valid phone number").max(30).optional().or(z.literal("")),
  invitationToken: z.string().trim().max(200).optional().or(z.literal("")),
});

export const paidVoteSchema = z.object({
  eventSlug: z.string().trim().min(1).max(100),
  candidateId: z.string().trim().min(1),
  quantity: z.coerce.number().int().min(1).max(100000),
  payerPhone: z.string().trim().min(8, "Enter the mobile money number").max(30),
  payerEmail: z.string().trim().email("Enter a valid email").max(200).optional().or(z.literal("")),
  method: z.enum(["MTN_MOMO", "QUATAPAY", "ORANGE_MONEY", "CARD", "BANK_TRANSFER"]),
  invitationToken: z.string().trim().max(200).optional().or(z.literal("")),
});

export const payoutSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than zero").max(1_000_000_000_000),
  method: z.enum(["MTN_MOMO", "ORANGE_MONEY", "BANK_TRANSFER"]),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  accountName: z.string().trim().max(140).optional().or(z.literal("")),
  accountNumber: z.string().trim().max(60).optional().or(z.literal("")),
  bankName: z.string().trim().max(140).optional().or(z.literal("")),
});

export const votingSettingsSchema = z.object({
  commissionPercent: z.coerce.number().min(0).max(100),
  minPricePerVote: z.coerce.number().min(0).max(1_000_000_000),
  maxPricePerVote: z.coerce.number().min(0).max(1_000_000_000_000),
  supportedCurrencies: z.string().trim().min(3).max(500),
  payoutHoldingDays: z.coerce.number().int().min(0).max(365),
  maxActiveEventsDefault: z.coerce.number().int().min(1).max(10000),
  maxCandidatesDefault: z.coerce.number().int().min(1).max(100000),
  paidVotingEnabledDefault: z.boolean(),
});
