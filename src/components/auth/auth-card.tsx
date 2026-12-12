import { ShieldCheck } from "lucide-react";
import { Logo } from "@/components/layout/logo";

export function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="w-full max-w-md">
      <div className="relative overflow-hidden rounded-[1.75rem] border border-primary/15 bg-gradient-to-b from-card via-card to-primary/[0.03] px-8 py-5 shadow-2xl shadow-primary/10">
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-[#7fe0d8] to-[#52d98b]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-20 -top-20 size-56 rounded-full bg-primary/15 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-24 -left-16 size-52 rounded-full bg-[#52d98b]/15 blur-3xl"
        />

        <div className="relative">
          <Logo className="mb-4" />

          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-2.5 py-0.5 text-[11px] font-medium text-primary">
            <ShieldCheck className="size-3" />
            Secure workspace access
          </span>

          <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>

          {children}
        </div>
      </div>
    </div>
  );
}
