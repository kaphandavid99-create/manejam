import { requireTenant } from "@/lib/auth/session";
import { modulesForType } from "@/lib/modules";
import { reportCardSignatories } from "@/lib/services/report-card";
import { OrgSettingsForm } from "@/components/forms/org-settings-form";
import { ImageUploader } from "@/components/forms/image-uploader";

export const metadata = { title: "Organization settings" };

export default async function SettingsPage() {
  const { organization: o } = await requireTenant("org:manage");
  return (
    <div className="space-y-6">
      <ImageUploader kind="logo" current={o.logoUrl} label="Organization logo" />
      <OrgSettingsForm
      modules={modulesForType(o.type).map(({ key, label }) => ({ key, label }))}
      initial={{
        name: o.name, email: o.email ?? "", phone: o.phone ?? "", address: o.address ?? "", city: o.city ?? "",
        country: o.country, currency: o.currency, timezone: o.timezone, dateFormat: o.dateFormat, modules: o.activeModules,
        signatories: reportCardSignatories(o.settings),
      }}
    />
    </div>
  );
}
