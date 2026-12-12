"use client";

import { useState, useTransition, type ComponentProps } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, Mail, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  requestPasswordReset,
  resetPassword,
  signInWithPassword,
  signUpWithPassword,
} from "@/app/(auth)/actions";

const inputCls = "h-12 rounded-xl border bg-transparent px-4 text-base";
const submitCls = "h-12 w-full rounded-xl text-base";

function FieldIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <Icon
      aria-hidden
      className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
    />
  );
}

function IconInput({
  icon,
  className,
  ...props
}: ComponentProps<typeof Input> & { icon: LucideIcon }) {
  return (
    <div className="relative">
      <FieldIcon icon={icon} />
      <Input {...props} className={cn(inputCls, "pl-10", className)} />
    </div>
  );
}

function PasswordInput({ id, value, onChange, placeholder, autoComplete }: {
  id: string; value: string; onChange: (v: string) => void; placeholder?: string; autoComplete?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <FieldIcon icon={Lock} />
      <Input
        id={id} type={show ? "text" : "password"} value={value}
        onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        autoComplete={autoComplete} className={`${inputCls} pl-10 pr-11`}
      />
      <button
        type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{message}</p>;
}

function FormNotice({ message }: { message: string | null }) {
  if (!message) return null;
  return <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400">{message}</p>;
}

export function SignInForm({ next }: { next?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      setError(null);
      const r = await signInWithPassword({ email, password });
      if (!r.ok) { setError(r.error); return; }
      router.push(next ?? "/dashboard");
      router.refresh();
    });

  return (
    <form
      className="mt-5 space-y-4"
      onSubmit={(e) => { e.preventDefault(); submit(); }}
    >
      <FormError message={error} />
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <IconInput id="email" icon={Mail} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Password</Label>
          <Link href="/forgot-password" className="text-xs font-medium text-primary underline-offset-4 hover:underline">
            Forgot password?
          </Link>
        </div>
        <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="current-password" />
      </div>
      <Button type="submit" size="lg" className={submitCls} disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

export function SignUpForm({ next }: { next?: string }) {
  const router = useRouter();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      setError(null);
      if (password !== confirm) { setError("Passwords do not match."); return; }
      const r = await signUpWithPassword({ firstName, lastName, email, password });
      if (!r.ok) { setError(r.error); return; }
      router.push(next ?? "/dashboard");
      router.refresh();
    });

  return (
    <form
      className="mt-5 space-y-4"
      onSubmit={(e) => { e.preventDefault(); submit(); }}
    >
      <FormError message={error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="firstName">First name</Label>
          <Input id="firstName" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Jane" className={inputCls} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="lastName">Last name</Label>
          <Input id="lastName" autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Doe" className={inputCls} />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <IconInput id="email" icon={Mail} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="new-password" />
        <p className="text-xs text-muted-foreground">At least 8 characters.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirm">Confirm password</Label>
        <PasswordInput id="confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" />
      </div>
      <Button type="submit" size="lg" className={submitCls} disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const [devLink, setDevLink] = useState<string | null>(null);

  const submit = () =>
    start(async () => {
      setError(null);
      setNotice(null);
      setDevLink(null);
      const r = await requestPasswordReset({ email });
      if (!r.ok) { setError(r.error); return; }
      if (!r.sent && r.link) {
        setDevLink(r.link);
        return;
      }
      setNotice("If an account exists for that email, we've sent a password reset link. Check your inbox (and spam folder).");
    });

  return (
    <form
      className="mt-5 space-y-4"
      onSubmit={(e) => { e.preventDefault(); submit(); }}
    >
      <FormError message={error} />
      <FormNotice message={notice} />
      {devLink && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm">
          <p className="font-medium text-amber-700 dark:text-amber-400">Email could not be sent (check RESEND_API_KEY / EMAIL_FROM). Dev reset link:</p>
          <a href={devLink} className="mt-1 block break-all font-medium text-primary underline underline-offset-4">{devLink}</a>
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <IconInput id="email" icon={Mail} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
      </div>
      <Button type="submit" size="lg" className={submitCls} disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      setError(null);
      if (password !== confirm) { setError("Passwords do not match."); return; }
      const r = await resetPassword({ token, password });
      if (!r.ok) { setError(r.error); return; }
      router.push("/dashboard");
      router.refresh();
    });

  return (
    <form
      className="mt-5 space-y-4"
      onSubmit={(e) => { e.preventDefault(); submit(); }}
    >
      <FormError message={error} />
      <div className="space-y-2">
        <Label htmlFor="password">New password</Label>
        <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="new-password" />
        <p className="text-xs text-muted-foreground">At least 8 characters.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirm">Confirm new password</Label>
        <PasswordInput id="confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" />
      </div>
      <Button type="submit" size="lg" className={submitCls} disabled={pending}>
        {pending ? "Updating…" : "Update password"}
      </Button>
    </form>
  );
}
