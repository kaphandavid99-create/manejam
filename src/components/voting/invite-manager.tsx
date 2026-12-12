"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { inviteVoters, revokeInvitation } from "@/app/(dashboard)/voting/[id]/actions";
import { formatDate } from "@/lib/utilities/format";

type Invitation = { id: string; email: string | null; status: string; createdAt: Date | string };

export function InviteManager({ eventId, invitations, canWrite, timezone }: {
  eventId: string; invitations: Invitation[]; canWrite: boolean; timezone: string;
}) {
  const router = useRouter();
  const [emails, setEmails] = useState("");
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      const r = await inviteVoters(eventId, { emails });
      if (!r.ok) { toast.error(r.error); return; }
      toast.success(`${r.count} invitation(s) created`);
      setEmails("");
      router.refresh();
    });

  return (
    <div className="space-y-4">
      {canWrite && (
        <div className="space-y-2">
          <Textarea rows={3} value={emails} onChange={(e) => setEmails(e.target.value)} placeholder="Emails, comma or newline separated…" />
          <Button size="sm" onClick={submit} disabled={pending || !emails.trim()}>{pending ? "Sending…" : "Send invitations"}</Button>
          <p className="text-xs text-muted-foreground">Each invitee gets a private link to vote. Invites are single-use.</p>
        </div>
      )}
      {invitations.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">No invitations yet.</p>
      ) : (
        <ul className="space-y-1.5">
          {invitations.map((i) => (
            <li key={i.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
              <span>{i.email ?? "—"}</span>
              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                {i.status.toLowerCase()} · {formatDate(i.createdAt, timezone)}
                {canWrite && i.status === "PENDING" && (
                  <Button variant="ghost" size="sm" disabled={pending}
                    onClick={() => start(async () => {
                      const r = await revokeInvitation(i.id, eventId);
                      if (r.ok) { toast.success("Invitation revoked"); router.refresh(); } else toast.error(r.error);
                    })}>
                    Revoke
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
