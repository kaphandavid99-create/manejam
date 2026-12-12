import { requireTenant } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { TeamManager } from "@/components/forms/team-manager";
import { ASSIGNABLE_ROLES } from "@/lib/validation/settings";
import { formatDate } from "@/lib/utilities/format";

export const metadata = { title: "Team" };

export default async function TeamPage() {
  const { user, organization, organizationId } = await requireTenant("members:manage");
  const [members, invitations] = await Promise.all([
    db.organizationMember.findMany({
      where: { organizationId, isActive: true },
      include: { user: true },
      orderBy: { createdAt: "asc" },
    }),
    db.invitation.findMany({
      where: { organizationId, status: "PENDING", expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <TeamManager
      roles={[...ASSIGNABLE_ROLES]}
      members={members.map((m) => ({
        id: m.id,
        name: [m.user.firstName, m.user.lastName].filter(Boolean).join(" ") || m.user.email,
        email: m.user.email,
        role: m.role,
        isSelf: m.userId === user.id,
      }))}
      invitations={invitations.map((i) => ({
        id: i.id, email: i.email, role: i.role, expiresAt: formatDate(i.expiresAt, organization.timezone, organization.dateFormat),
      }))}
    />
  );
}
