import Link from "next/link";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * "Deck" design language — a dark command-center hero panel followed by a
 * bento grid of analytics cards. Scoped per-page so the sidebar is untouched.
 */

export function DeckHero({
  eyebrow,
  title,
  subtitle,
  actions,
  stats,
  children,
  className,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  stats?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-3xl bg-[#0d1830] text-white",
        "bg-[radial-gradient(120%_160%_at_0%_0%,#1b3a6b_0%,#0d1830_45%,#0a1226_100%)]",
        className,
      )}
    >
      {/* decorative grid + glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.14]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.5) 1px, transparent 1px)",
          backgroundSize: "44px 44px",
          maskImage: "radial-gradient(80% 80% at 70% 20%, black, transparent)",
          WebkitMaskImage: "radial-gradient(80% 80% at 70% 20%, black, transparent)",
        }}
      />
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-brand/30 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-32 left-1/3 size-80 rounded-full bg-sky-500/20 blur-3xl" />

      <div className="relative p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            {eyebrow && (
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand">
                {eyebrow}
              </p>
            )}
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              {title}
            </h1>
            {subtitle && <div className="mt-2 text-sm text-slate-300">{subtitle}</div>}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
        {stats && (
          <div className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 backdrop-blur-sm lg:grid-cols-4">
            {stats}
          </div>
        )}
        {children}
      </div>
    </section>
  );
}

export function HeroStat({
  label,
  value,
  hint,
  spark,
  delta,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  spark?: number[];
  delta?: { value: number; suffix?: string };
  className?: string;
}) {
  return (
    <div className={cn("bg-[#0d1830]/80 p-4 sm:p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
            {label}
          </p>
          <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl">
            {value}
          </p>
        </div>
        {spark && spark.length > 1 && <Sparkline data={spark} className="mt-1 h-10 w-24 shrink-0" />}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
        {delta && <DeltaBadge {...delta} dark />}
        {hint && <span className="truncate">{hint}</span>}
      </div>
    </div>
  );
}

export function DeltaBadge({
  value,
  suffix = "%",
  invert = false,
  dark = false,
}: {
  value: number;
  suffix?: string;
  invert?: boolean;
  dark?: boolean;
}) {
  const good = invert ? value <= 0 : value >= 0;
  const flat = value === 0;
  const Icon = value >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
        flat
          ? dark ? "bg-white/10 text-slate-300" : "bg-muted text-muted-foreground"
          : good
            ? dark ? "bg-emerald-400/15 text-emerald-300" : "bg-emerald-500/10 text-emerald-600"
            : dark ? "bg-rose-400/15 text-rose-300" : "bg-rose-500/10 text-rose-600",
      )}
    >
      {!flat && <Icon className="size-3" />}
      {Math.abs(value)}
      {suffix}
    </span>
  );
}

export function Sparkline({
  data,
  className,
  stroke = "#2bb5aa",
}: {
  data: number[];
  className?: string;
  stroke?: string;
}) {
  if (data.length < 2) return null;
  const w = 100;
  const h = 32;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - 3 - ((v - min) / span) * (h - 6);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const line = pts.join(" ");
  const area = `0,${h} ${line} ${w},${h}`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={className} aria-hidden>
      <polygon points={area} fill={stroke} opacity={0.12} />
      <polyline points={line} fill="none" stroke={stroke} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={w} cy={Number(pts[pts.length - 1].split(",")[1])} r={2.5} fill={stroke} />
    </svg>
  );
}

/** Bento card with numbered eyebrow label. */
export function DeckCard({
  index,
  title,
  subtitle,
  action,
  children,
  className,
  bodyClassName,
}: {
  index?: string;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("flex flex-col overflow-hidden rounded-2xl border bg-card shadow-[0_1px_2px_rgb(23_43_77/0.05)]", className)}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-3 border-b px-5 py-4">
          <div className="min-w-0">
            {index && (
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brand">{index}</p>
            )}
            <h2 className="mt-0.5 truncate text-sm font-semibold tracking-tight">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={cn("flex-1 p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

/** Small dark "quick action" pill used inside/under the hero. */
export function QuickAction({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-slate-200 backdrop-blur transition-colors hover:border-brand/60 hover:bg-brand/15 hover:text-white"
    >
      {children}
    </Link>
  );
}

export function MiniStat({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: React.ReactNode;
  tone?: "default" | "warn" | "good";
}) {
  return (
    <div className="rounded-xl bg-muted/60 px-3.5 py-3">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-1 text-lg font-semibold tabular-nums tracking-tight",
          tone === "warn" && "text-destructive",
          tone === "good" && "text-emerald-600",
        )}
      >
        {value}
      </p>
    </div>
  );
}
