import { Prisma } from "@/generated/prisma/client";
import type { WalletEntryType } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { UserError } from "@/lib/actions";
import { getVotingSettings } from "@/lib/services/voting";

type Tx = Prisma.TransactionClient;

/** Fetches or creates the org's organizer wallet inside a transaction. */
export async function ensureWallet(tx: Tx, organizationId: string, currency: string) {
  return tx.organizerWallet.upsert({
    where: { organizationId },
    update: {},
    create: { organizationId, currency },
  });
}

type Entry = {
  organizationId: string;
  walletId: string;
  type: WalletEntryType;
  /** Positive credits the organizer, negative debits. */
  amount: Prisma.Decimal;
  currency: string;
  /** false = pending settlement during the holding period. */
  available?: boolean;
  reference?: string | null;
  paymentId?: string | null;
  payoutId?: string | null;
  memo?: string | null;
  createdById?: string | null;
};

/**
 * Appends a ledger entry and updates the cached wallet balances in the same
 * transaction. Balances are never edited without a corresponding entry.
 */
export async function postWalletEntry(tx: Tx, e: Entry) {
  const available = e.available ?? true;
  const signed = e.amount.abs();
  const isCredit = e.amount.gt(0);

  const wallet = await tx.organizerWallet.update({
    where: { id: e.walletId },
    data: {
      ...(isCredit
        ? available
          ? { availableBalance: { increment: signed }, lifetimeEarned: { increment: signed } }
          : { pendingBalance: { increment: signed }, lifetimeEarned: { increment: signed } }
        : available
          ? { availableBalance: { decrement: signed } }
          : { pendingBalance: { decrement: signed } }),
    },
  });

  // Never let the available balance go negative (e.g. manual adjustment errors).
  if (wallet.availableBalance.lt(0)) throw new UserError("Insufficient available balance.");

  return tx.walletTransaction.create({
    data: {
      organizationId: e.organizationId, walletId: e.walletId, type: e.type, amount: e.amount,
      currency: e.currency, available, reference: e.reference ?? null, paymentId: e.paymentId ?? null,
      payoutId: e.payoutId ?? null, memo: e.memo ?? null, createdById: e.createdById ?? null,
    },
  });
}

/** Moves pending entries older than the platform holding period into the available balance. */
export async function settlePendingEntries(now = new Date()) {
  const { payoutHoldingDays } = await getVotingSettings();
  if (payoutHoldingDays <= 0) return { settled: 0 };
  const cutoff = new Date(now.getTime() - payoutHoldingDays * 86_400_000);

  return db.$transaction(async (tx) => {
    const pending = await tx.walletTransaction.findMany({
      where: { available: false, createdAt: { lte: cutoff } },
      select: { id: true, walletId: true, amount: true },
    });
    if (pending.length === 0) return { settled: 0 };

    const byWallet = new Map<string, Prisma.Decimal>();
    for (const p of pending) byWallet.set(p.walletId, (byWallet.get(p.walletId) ?? new Prisma.Decimal(0)).plus(p.amount));

    for (const [walletId, net] of byWallet) {
      await tx.organizerWallet.update({
        where: { id: walletId },
        data: {
          pendingBalance: { decrement: net.abs() },
          availableBalance: { increment: net },
        },
      });
    }
    await tx.walletTransaction.updateMany({ where: { id: { in: pending.map((p) => p.id) } }, data: { available: true } });
    return { settled: pending.length };
  });
}

export async function getWalletSummary(organizationId: string) {
  await settlePendingEntries();
  const wallet = await db.organizerWallet.findUnique({ where: { organizationId } });
  const [paidOut, pendingPayouts] = await Promise.all([
    db.walletTransaction.aggregate({
      where: { organizationId, type: "PAYOUT_DEBIT" },
      _sum: { amount: true },
    }),
    db.payoutRequest.aggregate({
      where: { organizationId, status: { in: ["PENDING", "APPROVED"] } },
      _sum: { amount: true },
    }),
  ]);
  return {
    wallet,
    totalPaidOut: paidOut._sum.amount ? paidOut._sum.amount.abs() : new Prisma.Decimal(0),
    pendingPayouts: pendingPayouts._sum.amount ?? new Prisma.Decimal(0),
  };
}
