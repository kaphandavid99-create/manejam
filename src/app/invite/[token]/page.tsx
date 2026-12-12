import { Logo } from "@/components/layout/logo";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { AcceptInvite } from "./accept-invite";

export const metadata = { title: "Accept invitation" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  await requireUser();
  const invitation = await db.invitation.findUnique({
    where: { token },
    select: { status: true, expiresAt: true, role: true, organization: { select: { name: true } } },
  });
  const valid = invitation && invitation.status === "PENDING" && invitation.expiresAt > new Date();

  return (
    <div className="flex min-h-screen flex-col items-center px-5 py-10">
      <Logo />
      <div className="flex flex-1 items-center">
        <div className="w-full max-w-md space-y-4 rounded-xl border bg-card p-8 text-center shadow-sm">
          {valid ? (
            <>
              <h1 className="text-xl font-semibold text-primary">Join {invitation.organization.name}</h1>
              <p className="text-sm text-muted-foreground">
                You&apos;ve been invited as {invitation.role.replace("_", " ").toLowerCase()}.
              </p>
              <AcceptInvite token={token} />
            </>
          ) : (
            <>
              <h1 className="text-xl font-semibold text-primary">Invitation unavailable</h1>
              <p className="text-sm text-muted-foreground">This invitation is invalid, revoked or has expired. Ask the organization owner to send a new one.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
