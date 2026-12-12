"use server";

import { revalidatePath } from "next/cache";
import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/services/audit";
import { fail, firstIssue, UserError, type ActionResult } from "@/lib/actions";
import { payoutSchema } from "@/lib/validation/voting";
import { ensureWallet, getWalletSummary, postWalletEntry, settlePendingEntries } from "@/lib/services/wallet";
import { Prisma } from "@/generated/prisma/client";

export async function requestPayout(input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const { user, organizationId, organization } = await requireTenant("voting:finance");
    const p = payoutSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;

    if (d.method !== "BANK_TRANSFER" && !d.phone) return { ok: false, error: "Enter the mobile money number for this payout method." };
    if (d.method === "BANK_TRANSFER" && (!d.accountNumber || !d.accountName)) {
      return { ok: false, error: "Bank payouts need an account number and account name." };
    }

    await settlePendingEntries();
    const amount = new Prisma.Decimal(d.amount).toDecimalPlaces(2);

    const result = await db.$transaction(async (tx) => {
      const wallet = await ensureWallet(tx, organizationId, organization.currency);
      const fresh = await tx.organizerWallet.findUniqueOrThrow({ where: { id: wallet.id } });
      if (fresh.availableBalance.lt(amount)) {
        throw new UserError(`Insufficient available balance (${fresh.availableBalance.toString()} ${fresh.currency}). Pending funds must settle first.`);
      }
      const payout = await tx.payoutRequest.create({
        data: {
          organizationId, amount, currency: organization.currency, method: d.method,
          details: { phone: d.phone || null, accountName: d.accountName || null, accountNumber: d.accountNumber || null, bankName: d.bankName || null },
          requestedById: user.id,
        },
      });
      await postWalletEntry(tx, {
        organizationId, walletId: wallet.id, type: "PAYOUT_DEBIT", amount: amount.neg(),
        currency: organization.currency, available: true, payoutId: payout.id,
        memo: `Payout request ${payout.id.slice(-6)}`,
      });
      return payout;
    });

    await logAudit({ organizationId, userId: user.id, action: "voting.payout_requested", entity: "PayoutRequest", entityId: result.id, metadata: { amount: amount.toString(), method: d.method } });
    revalidatePath("/voting/finance");
    return { ok: true, id: result.id };
  } catch (err) {
    return fail(err);
  }
}

export async function cancelPayout(payoutId: string): Promise<ActionResult> {
  try {
    const { user, organizationId } = await requireTenant("voting:finance");
    const result = await db.$transaction(async (tx) => {
      const payout = await tx.payoutRequest.findFirst({ where: { id: payoutId, organizationId, status: "PENDING" } });
      if (!payout) throw new UserError("Payout request not found or already processed.");
      await tx.payoutRequest.update({ where: { id: payout.id }, data: { status: "CANCELLED" } });
      const wallet = await tx.organizerWallet.findUniqueOrThrow({ where: { organizationId } });
      await postWalletEntry(tx, {
        organizationId, walletId: wallet.id, type: "PAYOUT_REVERSAL", amount: payout.amount,
        currency: payout.currency, available: true, payoutId: payout.id,
        memo: `Payout ${payout.id.slice(-6)} cancelled`, createdById: user.id,
      });
      return payout;
    });
    await logAudit({ organizationId, userId: user.id, action: "voting.payout_cancelled", entity: "PayoutRequest", entityId: result.id });
    revalidatePath("/voting/finance");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function getFinanceData(organizationId: string) {
  const summary = await getWalletSummary(organizationId);
  const [entries, payouts, stats] = await Promise.all([
    db.walletTransaction.findMany({
      where: { organizationId }, orderBy: { createdAt: "desc" }, take: 100,
      select: { id: true, type: true, amount: true, currency: true, available: true, reference: true, memo: true, createdAt: true },
    }),
    db.payoutRequest.findMany({
      where: { organizationId }, orderBy: { createdAt: "desc" }, take: 50,
      select: { id: true, amount: true, currency: true, method: true, status: true, reference: true, createdAt: true, processedAt: true },
    }),
    db.votingPayment.groupBy({
      by: ["status"], where: { organizationId },
      _sum: { amount: true, commissionAmount: true, organizerAmount: true }, _count: { _all: true },
    }),
  ]);
  return { ...summary, entries, payouts, stats };
}
