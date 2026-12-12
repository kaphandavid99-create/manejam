import { redirect } from "next/navigation";
import { Logo } from "@/components/layout/logo";
import { OnboardingForm } from "@/components/forms/onboarding-form";
import { getTenantContext } from "@/lib/auth/session";

export const metadata = { title: "Create your workspace" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const ctx = await getTenantContext();
  if (!ctx) redirect("/sign-in");
  const { new: isNew } = await searchParams;
  if (ctx.membership && !isNew) redirect("/dashboard");

  return (
    <div className="flex min-h-screen flex-col items-center px-5 py-10">
      <Logo />
      <div className="flex flex-1 items-center py-10">
        <OnboardingForm />
      </div>
    </div>
  );
}
