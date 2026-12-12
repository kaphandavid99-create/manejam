"use client";

import { useTransition } from "react";
import { toast } from "sonner";

type Result = { ok: boolean; error?: string };

/** Runs a server action with a pending flag and toast feedback. */
export function useRun() {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Result>, success: string, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(success);
        after?.();
      } else toast.error(r.error ?? "Failed");
    });
  return { pending, run };
}
