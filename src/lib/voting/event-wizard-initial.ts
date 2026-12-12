export type EventWizardInitial = {
  title: string; description: string; eventCategory: string; coverImageUrl: string; logoUrl: string; rules: string;
  mode: "FREE" | "PAID"; access: "PUBLIC" | "INVITE_ONLY";
  resultsVisibility: "LIVE" | "AFTER_CLOSE" | "HIDDEN";
  isSecretBallot: boolean; pricePerVote: string; currency: string;
  minVotes: string; maxVotes: string; maxVotesPerVoter: string;
  requireEmail: boolean; requirePhone: boolean;
  votingOpensAt: string; votingClosesAt: string;
};

const toLocalInput = (d: Date | string | null | undefined) => {
  if (!d) return "";
  const dt = new Date(d);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
};

export function eventToWizardInitial(e: {
  title: string; description: string | null; eventCategory: string; coverImageUrl: string | null; logoUrl: string | null;
  rules: string | null; mode: "FREE" | "PAID"; access: "PUBLIC" | "INVITE_ONLY";
  resultsVisibility: "LIVE" | "AFTER_CLOSE" | "HIDDEN"; isSecretBallot: boolean;
  pricePerVote: { toString(): string } | null; currency: string; minVotes: number; maxVotes: number | null;
  maxVotesPerVoter: number; verification: unknown; votingOpensAt: Date | null; votingClosesAt: Date | null;
}): EventWizardInitial {
  const v = (e.verification ?? {}) as { requireEmail?: boolean; requirePhone?: boolean };
  return {
    title: e.title, description: e.description ?? "", eventCategory: e.eventCategory,
    coverImageUrl: e.coverImageUrl ?? "", logoUrl: e.logoUrl ?? "", rules: e.rules ?? "",
    mode: e.mode, access: e.access, resultsVisibility: e.resultsVisibility, isSecretBallot: e.isSecretBallot,
    pricePerVote: e.pricePerVote?.toString() ?? "", currency: e.currency,
    minVotes: String(e.minVotes), maxVotes: e.maxVotes != null ? String(e.maxVotes) : "",
    maxVotesPerVoter: String(e.maxVotesPerVoter),
    requireEmail: Boolean(v.requireEmail), requirePhone: Boolean(v.requirePhone),
    votingOpensAt: toLocalInput(e.votingOpensAt), votingClosesAt: toLocalInput(e.votingClosesAt),
  };
}
