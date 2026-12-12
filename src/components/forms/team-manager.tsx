"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { changeMemberRole, inviteMember, removeMember, revokeInvitation } from "@/app/(dashboard)/settings/actions";

type Member = { id: string; name: string; email: string; role: string; isSelf: boolean };
type Invite = { id: string; email: string; role: string; expiresAt: string };

const label = (r: string) => r.replace("_", " ").toLowerCase();

export function TeamManager({ members, invitations, roles }: { members: Member[]; invitations: Invite[]; roles: string[] }) {
  const [pending, start] = useTransition();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("EMPLOYEE");
  const [link, setLink] = useState<string | null>(null);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, success: string) =>
    start(async () => {
      const res = await fn();
      if (res.ok) toast.success(success);
      else toast.error(res.error ?? "Failed");
    });

  const invite = () =>
    start(async () => {
      const res = await inviteMember({ email, role });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setEmail("");
      setLink(res.emailed ? null : res.link);
      toast.success(res.emailed ? "Invitation emailed" : "Invitation created — share the link below");
    });

  return (
    <div className="space-y-8">
      <section className="space-y-3 rounded-xl border bg-card p-6">
        <h2 className="font-medium">Invite a team member</h2>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input type="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="sm:max-w-xs" />
          <select value={role} onChange={(e) => setRole(e.target.value)} className="h-8 rounded-lg border bg-transparent px-2 text-sm capitalize">
            {roles.map((r) => <option key={r} value={r}>{label(r)}</option>)}
          </select>
          <Button onClick={invite} disabled={pending || !email}>Send invite</Button>
        </div>
        {link && (
          <div className="flex items-center gap-2 rounded-md bg-muted p-2 text-xs">
            <code className="flex-1 truncate">{link}</code>
            <Button size="icon-sm" variant="ghost" aria-label="Copy link" onClick={() => navigator.clipboard.writeText(link).then(() => toast.success("Copied"))}><Copy className="size-3.5" /></Button>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">Members ({members.length})</h2>
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Role</TableHead><TableHead className="w-24" /></TableRow></TableHeader>
            <TableBody>
              {members.map((m) => (
                <TableRow key={m.id}>
                  <TableCell><div className="font-medium">{m.name}</div><div className="text-xs text-muted-foreground">{m.email}</div></TableCell>
                  <TableCell>
                    {m.role === "OWNER" || m.isSelf ? (
                      <Badge variant="secondary" className="capitalize">{label(m.role)}</Badge>
                    ) : (
                      <select
                        defaultValue={m.role} disabled={pending}
                        onChange={(e) => run(() => changeMemberRole(m.id, e.target.value), "Role updated")}
                        className="h-8 rounded-lg border bg-transparent px-2 text-sm capitalize"
                      >
                        {roles.map((r) => <option key={r} value={r}>{label(r)}</option>)}
                      </select>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {m.role !== "OWNER" && !m.isSelf && (
                      <Button variant="ghost" size="sm" disabled={pending} onClick={() => { if (confirm(`Remove ${m.name}?`)) run(() => removeMember(m.id), "Member removed"); }}>Remove</Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">Pending invitations</h2>
        {invitations.length === 0 ? (
          <p className="rounded-xl border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">No pending invitations.</p>
        ) : (
          <div className="divide-y rounded-xl border bg-card">
            {invitations.map((i) => (
              <div key={i.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                <div><span className="font-medium">{i.email}</span> <span className="text-muted-foreground capitalize">· {label(i.role)} · expires {i.expiresAt}</span></div>
                <Button variant="ghost" size="sm" disabled={pending} onClick={() => run(() => revokeInvitation(i.id), "Invitation revoked")}>Revoke</Button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
