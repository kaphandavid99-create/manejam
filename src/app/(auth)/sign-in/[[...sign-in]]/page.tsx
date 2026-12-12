import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { GoogleAuthButton } from "@/components/auth/google-auth";
import { AuthCard } from "@/components/auth/auth-card";
import { SignInForm } from "@/components/auth/credential-forms";

export const metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  missing_params: "Sign-in could not be completed. Please try again.",
  state_expired: "Your sign-in session expired. Please try again.",
  state_mismatch: "Sign-in verification failed. Please try again.",
  email_unverified: "Your Google account email is not verified.",
  oauth_failed: "Google sign-in failed. Please try again.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  if (await getCurrentUser()) redirect("/dashboard");

  const { next, error } = await searchParams;
  const safeNext = next?.startsWith("/") && !next.startsWith("//") ? next : undefined;

  return (
    <AuthCard title="Welcome back" subtitle="Sign in to your Manejam workspace.">
      {error && ERRORS[error] && (
        <p className="mt-5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
          {ERRORS[error]}
        </p>
      )}

      <SignInForm next={safeNext} />

      <div className="my-6 flex items-center gap-3 text-sm text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or continue with
        <span className="h-px flex-1 bg-border" />
      </div>

      <GoogleAuthButton next={safeNext} className="h-12 rounded-xl text-base" />

      <p className="mt-5 text-center text-sm text-muted-foreground">
        New to Manejam?{" "}
        <Link
          href={`/sign-up${safeNext ? `?next=${encodeURIComponent(safeNext)}` : ""}`}
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </AuthCard>
  );
}
