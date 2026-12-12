"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CloudOff, RefreshCw, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  discardConflict, flushQueue, isOnline, listConflicts, listQueue, onQueueChange, retryConflict,
  type SyncConflict,
} from "@/lib/offline/queue";

/** Registers the service worker and keeps the offline queue in sync. Render once in the dashboard. */
export function OfflineSync() {
  const router = useRouter();
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
  const [open, setOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const refresh = useCallback(async () => {
    const [q, c] = await Promise.all([listQueue(), listConflicts()]);
    setPending(q.length);
    setConflicts(c);
  }, []);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});

    let cancelled = false;
    const boot = async () => {
      await refresh();
      if (!cancelled) setOnline(isOnline());
    };
    void boot();

    const off = onQueueChange(() => {
      setOnline(isOnline());
      void refresh();
    });
    const onOnline = () => {
      setOnline(true);
      setSyncing(true);
      flushQueue()
        .then((s) => {
          if (s.applied + s.conflicts > 0) {
            toast.success(`Synced ${s.applied} offline change(s)${s.conflicts ? ` · ${s.conflicts} need review` : ""}`);
            router.refresh();
          }
        })
        .finally(() => {
          setSyncing(false);
          void refresh();
        });
    };
    window.addEventListener("online", onOnline);
    return () => {
      cancelled = true;
      off();
      window.removeEventListener("online", onOnline);
    };
  }, [refresh, router]);

  const syncNow = async () => {
    setSyncing(true);
    const s = await flushQueue();
    setSyncing(false);
    refresh();
    if (s.applied + s.conflicts + s.errors > 0) {
      toast.success(`Sync finished: ${s.applied} applied${s.conflicts ? `, ${s.conflicts} conflict(s)` : ""}${s.errors ? `, ${s.errors} failed` : ""}`);
      if (s.applied > 0) router.refresh();
    }
  };

  if (online && pending === 0 && conflicts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2">
      {open && conflicts.length > 0 && (
        <div className="w-80 rounded-xl border bg-card p-3 shadow-lg">
          <p className="mb-2 text-sm font-semibold">Sync conflicts</p>
          <p className="mb-2 text-xs text-muted-foreground">
            These changes were saved offline but the server data changed since. Retry to overwrite, or discard.
          </p>
          <ul className="max-h-56 space-y-2 overflow-y-auto">
            {conflicts.map((c) => (
              <li key={c.id} className="rounded-lg border p-2 text-xs">
                <p className="font-medium">{c.type === "attendance.save" ? "Attendance" : "Exam results"}</p>
                <p className="text-muted-foreground">{c.reason}</p>
                <div className="mt-1.5 flex gap-1">
                  <Button size="sm" variant="outline" className="h-6 px-2 text-[11px]" onClick={async () => { await retryConflict(c.id); refresh(); }}>Retry</Button>
                  <Button size="sm" variant="ghost" className="h-6 px-2 text-[11px]" onClick={async () => { await discardConflict(c.id); refresh(); }}>Discard</Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-xs shadow-lg">
        {!online ? (
          <>
            <CloudOff className="size-3.5 text-amber-500" />
            <span className="font-medium">Offline{pending > 0 ? ` · ${pending} pending` : ""}</span>
          </>
        ) : syncing ? (
          <>
            <RefreshCw className="size-3.5 animate-spin text-brand" />
            <span className="font-medium">Syncing…</span>
          </>
        ) : (
          <>
            {conflicts.length > 0 && <TriangleAlert className="size-3.5 text-destructive" />}
            <span className="font-medium">
              {pending > 0 ? `${pending} change${pending === 1 ? "" : "s"} to sync` : `${conflicts.length} conflict${conflicts.length === 1 ? "" : "s"}`}
            </span>
            {pending > 0 && (
              <Button size="sm" variant="ghost" className="h-6 px-2 text-[11px]" onClick={syncNow} disabled={syncing}>
                Sync now
              </Button>
            )}
            {conflicts.length > 0 && (
              <Button size="sm" variant="ghost" className="h-6 px-2 text-[11px]" onClick={() => setOpen((o) => !o)}>
                {open ? "Hide" : "Review"}
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
