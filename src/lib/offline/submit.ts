/**
 * Runs a server action when online; when offline (or the request fails at the
 * network level) the mutation is stored in the local queue and synced later.
 */

import { enqueueMutation, isOnline } from "@/lib/offline/queue";
import type { ActionResult } from "@/lib/actions";

export type SubmitOutcome =
  | { kind: "synced"; result: { ok: true } & Record<string, unknown> }
  | { kind: "queued" }
  | { kind: "failed"; error: string };

function isNetworkError(err: unknown): boolean {
  return err instanceof TypeError || (err instanceof Error && /fetch|network|load failed/i.test(err.message));
}

export async function submitOrQueue(opts: {
  /** Server action to call while online. */
  action: () => Promise<ActionResult<Record<string, unknown>>>;
  /** Queue mutation type, e.g. "attendance.save". */
  type: string;
  /** Payload stored in the queue — must match what the sync endpoint expects. */
  payload: unknown;
}): Promise<SubmitOutcome> {
  if (!isOnline()) {
    await enqueueMutation(opts.type, opts.payload);
    return { kind: "queued" };
  }
  try {
    const result = await opts.action();
    if (result.ok) return { kind: "synced", result: result as { ok: true } & Record<string, unknown> };
    return { kind: "failed", error: result.error };
  } catch (err) {
    if (isNetworkError(err)) {
      await enqueueMutation(opts.type, opts.payload);
      return { kind: "queued" };
    }
    throw err;
  }
}
