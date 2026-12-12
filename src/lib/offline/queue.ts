/**
 * Offline mutation queue. Mutations are enqueued locally when the device is
 * offline (or a request fails at the network level) and flushed to
 * POST /api/sync when connectivity returns. The server applies each one and
 * reports per-item status; conflicts are moved to the "conflicts" store for
 * manual review instead of silently overwriting newer data.
 */

import { idbAll, idbDelete, idbPut } from "@/lib/offline/db";

export interface SyncMutation {
  id: string;
  /** e.g. "attendance.save", "results.save" */
  type: string;
  payload: unknown;
  createdAt: number;
  attempts: number;
}

export interface SyncConflict {
  id: string;
  type: string;
  payload: unknown;
  createdAt: number;
  reason: string;
  details?: unknown;
}

export type SyncItemStatus = "applied" | "conflict" | "error";

export interface SyncResult {
  id: string;
  status: SyncItemStatus;
  error?: string;
  conflicts?: { key: string; reason: string }[];
}

const QUEUE_EVENT = "manejam:queue-changed";

function notify() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(QUEUE_EVENT));
}

export function onQueueChange(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(QUEUE_EVENT, cb);
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener(QUEUE_EVENT, cb);
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function isOnline(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine;
}

export async function enqueueMutation(type: string, payload: unknown): Promise<SyncMutation> {
  const mutation: SyncMutation = {
    id: crypto.randomUUID(),
    type,
    payload,
    createdAt: Date.now(),
    attempts: 0,
  };
  await idbPut<SyncMutation>("queue", mutation);
  notify();
  return mutation;
}

export function listQueue(): Promise<SyncMutation[]> {
  return idbAll<SyncMutation>("queue").then((rows) => rows.sort((a, b) => a.createdAt - b.createdAt));
}

export async function queueCount(): Promise<number> {
  return (await listQueue()).length;
}

export function listConflicts(): Promise<SyncConflict[]> {
  return idbAll<SyncConflict>("conflicts").then((rows) => rows.sort((a, b) => b.createdAt - a.createdAt));
}

export async function conflictCount(): Promise<number> {
  return (await listConflicts()).length;
}

export async function discardConflict(id: string): Promise<void> {
  await idbDelete("conflicts", id);
  notify();
}

/** Put a conflicted mutation back on the queue so it can be re-applied (last-write-wins). */
export async function retryConflict(id: string): Promise<void> {
  const conflicts = await listConflicts();
  const c = conflicts.find((x) => x.id === id);
  if (!c) return;
  await idbPut<SyncMutation>("queue", { id: c.id, type: c.type, payload: c.payload, createdAt: c.createdAt, attempts: 0 });
  await idbDelete("conflicts", id);
  notify();
}

const MAX_ATTEMPTS = 8;

let flushing = false;

/** Sends all queued mutations to the server. Safe to call repeatedly; no-ops while offline or already flushing. */
export async function flushQueue(): Promise<{ applied: number; conflicts: number; errors: number }> {
  if (flushing || !isOnline() || typeof window === "undefined") return { applied: 0, conflicts: 0, errors: 0 };
  flushing = true;
  const summary = { applied: 0, conflicts: 0, errors: 0 };
  try {
    const queue = await listQueue();
    if (queue.length === 0) return summary;

    const res = await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mutations: queue }),
    });
    if (!res.ok) throw new Error(`Sync failed (${res.status})`);

    const { results } = (await res.json()) as { results: SyncResult[] };
    const byId = new Map(results.map((r) => [r.id, r]));

    for (const m of queue) {
      const r = byId.get(m.id);
      if (!r) continue; // server didn't see it — leave queued
      if (r.status === "applied") {
        await idbDelete("queue", m.id);
        summary.applied++;
      } else if (r.status === "conflict") {
        await idbDelete("queue", m.id);
        await idbPut<SyncConflict>("conflicts", {
          id: m.id, type: m.type, payload: m.payload, createdAt: m.createdAt,
          reason: "The server data changed after this was saved offline.",
          details: r.conflicts,
        });
        summary.conflicts++;
      } else {
        const attempts = m.attempts + 1;
        if (attempts >= MAX_ATTEMPTS) {
          await idbDelete("queue", m.id);
          await idbPut<SyncConflict>("conflicts", {
            id: m.id, type: m.type, payload: m.payload, createdAt: m.createdAt,
            reason: r.error ?? "Sync failed repeatedly.",
          });
          summary.conflicts++;
        } else {
          await idbPut<SyncMutation>("queue", { ...m, attempts });
          summary.errors++;
        }
      }
    }
    notify();
    return summary;
  } catch {
    // Network still down or server unreachable — keep everything queued.
    return summary;
  } finally {
    flushing = false;
  }
}
