"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteVotingEvent, setVotingEventStatus } from "@/app/(dashboard)/voting/actions";

const ACTIONS: Record<string, { label: string; action: string; variant?: "default" | "outline" | "destructive" }[]> = {
  DRAFT: [
    { label: "Publish", action: "publish" },
    { label: "Delete", action: "__delete", variant: "destructive" },
  ],
  PUBLISHED: [
    { label: "Pause voting", action: "pause", variant: "outline" },
    { label: "Close voting", action: "close", variant: "outline" },
    { label: "Unpublish", action: "unpublish", variant: "outline" },
  ],
  PAUSED: [
    { label: "Resume voting", action: "resume" },
    { label: "Close voting", action: "close", variant: "outline" },
    { label: "Unpublish", action: "unpublish", variant: "outline" },
  ],
  CLOSED: [{ label: "Archive", action: "archive", variant: "outline" }],
  ARCHIVED: [],
  SUSPENDED: [],
};

export function EventStatusActions({ eventId, status, canWrite, publicUrl }: {
  eventId: string; status: string; canWrite: boolean; publicUrl: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const actions = canWrite ? (ACTIONS[status] ?? []) : [];

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, msg: string, href?: string) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(msg);
        if (href) router.push(href); else router.refresh();
      } else toast.error(r.error ?? "Failed");
    });

  const copyLink = () => {
    void navigator.clipboard.writeText(publicUrl).then(() => toast.success("Public link copied"));
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status !== "DRAFT" && status !== "ARCHIVED" && (
        <Button variant="outline" size="sm" onClick={copyLink}>Copy public link</Button>
      )}
      {actions.map((a) =>
        a.action === "__delete" ? (
          <Button key={a.action} variant="destructive" size="sm" disabled={pending}
            onClick={() => {
              if (!confirm("Delete this draft event? This cannot be undone.")) return;
              run(() => deleteVotingEvent(eventId), "Event deleted", "/voting");
            }}>
            {a.label}
          </Button>
        ) : (
          <Button key={a.action} variant={a.variant ?? "default"} size="sm" disabled={pending}
            onClick={() => run(() => setVotingEventStatus(eventId, a.action), `Event ${a.action}d`)}>
            {a.label}
          </Button>
        ),
      )}
    </div>
  );
}
