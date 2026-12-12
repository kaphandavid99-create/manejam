"use client";

import Link from "next/link";
import {
  ArrowRight, BarChart3, BookOpen, Boxes, CalendarCheck, Check, GraduationCap, Landmark,
  Languages, RefreshCcw, Receipt, ShieldCheck, ShoppingCart, Users, Vote, Wallet,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/utilities/format";
import { HeroScene } from "./lazy-scenes";
import { motion, useInView } from "framer-motion";
import { useRef } from "react";

function ScrollReveal({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });

  return (
    <motion.div
      ref={ref}
      className={className}
      initial={{ filter: "blur(10px)", opacity: 0, y: 30 }}
      animate={isInView ? { filter: "blur(0px)", opacity: 1, y: 0 } : { filter: "blur(10px)", opacity: 0, y: 30 }}
      transition={{ duration: 0.8, delay, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

const schoolFeatures = [
  { icon: GraduationCap, title: "Students & guardians", text: "Admissions, profiles, documents, promotions and transfers." },
  { icon: CalendarCheck, title: "Attendance", text: "Daily registers with present, absent, late and excused states." },
  { icon: BookOpen, title: "Exams & report cards", text: "Grading scales, rankings and printable results." },
  { icon: Wallet, title: "Fees & receipts", text: "Fee structures, discounts, scholarships and balances." },
];

const businessFeatures = [
  { icon: Boxes, title: "Inventory", text: "Multi-warehouse stock, movements and low-stock alerts." },
  { icon: ShoppingCart, title: "Point of sale", text: "Fast checkout with barcodes, credit sales and refunds." },
  { icon: Receipt, title: "Purchases & suppliers", text: "Purchase orders that update stock on receipt." },
  { icon: Landmark, title: "Finance", text: "Revenue, expenses and profit calculated from real transactions." },
];

const votingFeatures = [
  { icon: Vote, title: "Elections & polls", text: "Run free or paid votes with candidates, categories and custom rules." },
  { icon: Users, title: "Voter invites", text: "Invite voters by email or phone link, or keep your event open to the public." },
  { icon: ShieldCheck, title: "Secret ballots", text: "Optional secret ballots, email/phone verification and fraud protection." },
  { icon: BarChart3, title: "Live results", text: "Real-time tallies, percentages and auditable vote records." },
];

const moduleGroups = [
  {
    index: "01",
    title: "School management",
    caption: "People, learning and money.",
    panelClass: "bg-[#2bb5aa] text-[#06231f]",
    features: schoolFeatures,
  },
  {
    index: "02",
    title: "Business management",
    caption: "Stock, sales and cashflow.",
    panelClass: "bg-white text-[#172b4d]",
    features: businessFeatures,
  },
  {
    index: "03",
    title: "Voting & polls",
    caption: "Trustworthy decisions, live.",
    panelClass: "bg-[#f2b33d] text-[#172b4d]",
    features: votingFeatures,
  },
] as const;

const steps = [
  {
    n: "01",
    phase: "Foundation",
    title: "Create your workspace",
    text: "Sign up, choose school, business or both, then set the currency and timezone your team actually uses.",
    outputs: ["Organization", "Modules", "Region"],
  },
  {
    n: "02",
    phase: "Access",
    title: "Shape the team",
    text: "Turn on only what you need, then invite teachers, staff, accountants or managers with the right level of access.",
    outputs: ["Roles", "Invites", "Permissions"],
  },
  {
    n: "03",
    phase: "Operations",
    title: "Run with clarity",
    text: "Record attendance, stock, fees, sales and votes while reports stay connected to the same source of truth.",
    outputs: ["Records", "Reports", "Audit trail"],
  },
];

const benefits = [
  { icon: ShieldCheck, title: "Isolated by design", text: "Every organization's data is separated and enforced on the server." },
  { icon: Users, title: "Role-based access", text: "Teachers, accountants, cashiers and parents each get the right view." },
  { icon: BarChart3, title: "Real numbers", text: "Dashboards are computed from your records, never hardcoded." },
];

const faqs = [
  {
    icon: GraduationCap,
    q: "Can I use Manejam for both a school and a business?",
    a: "Yes. Choose the Both option and enable the school and business modules side by side in one workspace — one login, one set of people, shared payments and reports.",
  },
  {
    icon: ShieldCheck,
    q: "Is my data separate from other organizations?",
    a: "Yes. Every record belongs to one organization and every query is scoped and authorized on the server. Nothing crosses workspaces.",
  },
  {
    icon: Wallet,
    q: "Which payment methods are supported?",
    a: "Cash, bank transfer, card, MTN Mobile Money and Orange Money can be recorded today. Online provider integrations activate once you add your provider credentials.",
  },
  {
    icon: RefreshCcw,
    q: "Can I change plans later?",
    a: "Yes. You can upgrade or downgrade at any time from billing settings, and trials are configurable — no lock-in.",
  },
  {
    icon: Vote,
    q: "Can I run elections and polls?",
    a: "Yes. Create free or paid votes with candidates, categories and custom rules. Invite voters by email or phone link, or keep the event open to the public — secret ballots and fraud protection included.",
  },
  {
    icon: Languages,
    q: "Does it support French?",
    a: "The interface is English today and architected for French translations, so adding the locale is a matter of when, not if.",
  },
];

export type PricingPlan = {
  code: string; name: string; description: string | null; priceMonthly: number; currency: string; features: string[];
};

export function Hero() {
  return (
    <section className="relative mx-auto max-w-6xl px-5 pb-16 pt-28 text-center sm:pt-36">
      <HeroScene />
      <ScrollReveal>
        <p className="mx-auto w-fit rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
          For schools, businesses and both
        </p>
      </ScrollReveal>
      <ScrollReveal delay={0.1}>
        <h1 className="hero-heading-gradient font-display mx-auto mt-6 max-w-3xl text-balance text-4xl font-semibold tracking-tight sm:text-6xl sm:leading-[1.05]">
          Everything you need to manage. All in <span className="text-amber-500">one place.</span>
        </h1>
      </ScrollReveal>
      <ScrollReveal delay={0.2}>
        <p className="mx-auto mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground">
          From classrooms to businesses, Manejam simplifies your operations, organizes your records, and gives you
          complete control of your organization.
        </p>
      </ScrollReveal>
      <ScrollReveal delay={0.3}>
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href="/sign-up" className={cn(buttonVariants({ size: "lg" }), "h-11 px-6")}>
            Get Started <ArrowRight className="ml-1 size-4" />
          </Link>
          <a href="#features" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-6")}>
            Explore Features
          </a>
        </div>
      </ScrollReveal>
      <ScrollReveal delay={0.4}>
        <div className="mx-auto mt-16 grid max-w-4xl grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border text-left sm:grid-cols-4">
          {[["Multi-tenant", "Isolated workspaces"], ["11 roles", "Granular permissions"], ["XAF & more", "Multi-currency"], ["School + Business", "One platform"]].map(([a, b]) => (
            <div key={a} className="bg-card p-5">
              <p className="font-semibold text-primary">{a}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{b}</p>
            </div>
          ))}
        </div>
      </ScrollReveal>
    </section>
  );
}

const sharedSignals = [
  { icon: Users, label: "People" },
  { icon: Wallet, label: "Payments" },
  { icon: BarChart3, label: "Reports" },
];

function ConvergenceTrack({ direction }: { direction: "left" | "right" }) {
  return (
    <div className="relative hidden h-px flex-1 bg-gradient-to-r from-transparent via-white/25 to-transparent md:block">
      <motion.span
        className="absolute top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-[#2bb5aa] shadow-[0_0_12px_2px_rgba(43,181,170,0.7)]"
        animate={direction === "left" ? { left: ["0%", "100%"] } : { left: ["100%", "0%"] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }}
      />
    </div>
  );
}

function WorldCluster({ title, caption, items }: { title: string; caption: string; items: string[] }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-sm">
      <p className="font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-[#2bb5aa]">{title}</p>
      <p className="mt-1 text-xs text-white/45">{caption}</p>
      <ul className="mt-4 space-y-2">
        {items.map((item) => (
          <li
            key={item}
            className="flex items-center gap-2.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-2 text-[13px] text-white/75"
          >
            <span className="size-1.5 rounded-full bg-white/30" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Features() {
  return (
    <section id="features" className="px-5 py-16 sm:py-24">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-[#0b1730] text-white shadow-sm shadow-primary/10">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute inset-0 bg-[linear-gradient(145deg,rgba(255,255,255,0.07),transparent_38%),radial-gradient(60rem_24rem_at_50%_-10%,rgba(21,154,145,0.28),transparent_60%)]" />
          <div
            className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:44px_44px]"
            style={{
              maskImage: "linear-gradient(to bottom, black 0%, transparent 70%)",
              WebkitMaskImage: "linear-gradient(to bottom, black 0%, transparent 70%)",
            }}
          />
        </div>

        <div className="relative px-6 pb-10 pt-12 sm:px-10 sm:pt-16">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-end">
            <ScrollReveal>
              <div>
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-[#2bb5aa]">
                  One system. Two worlds.
                </p>
                <h2 className="font-display mt-5 max-w-lg text-balance text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
                  Scattered tools, <span className="text-[#2bb5aa]">finally</span> in one place.
                </h2>
                <p className="mt-5 max-w-md text-pretty text-[15px] leading-7 text-white/60 sm:text-base">
                  Manejam replaces scattered spreadsheets and disconnected tools with modules that share people,
                  payments and reports.
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.15}>
              <div className="flex flex-col items-center gap-4 md:flex-row md:gap-0">
                <div className="w-full md:flex-1">
                  <WorldCluster
                    title="School world"
                    caption="Classrooms, fees and results"
                    items={["Students & guardians", "Attendance", "Exams & report cards", "Fees & receipts"]}
                  />
                </div>
                <ConvergenceTrack direction="left" />
                <div className="flex flex-col items-center gap-2 py-2 md:px-5">
                  <div className="relative grid size-20 place-items-center">
                    <span className="absolute inset-0 rounded-full border border-dashed border-[#2bb5aa]/40 [animation:spin_14s_linear_infinite]" />
                    <span className="absolute inset-2 rounded-full border border-white/10" />
                    <span className="grid size-11 place-items-center rounded-full bg-[#2bb5aa] font-display text-lg font-bold text-[#06231f] shadow-[0_0_28px_rgba(43,181,170,0.45)]">
                      M
                    </span>
                  </div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/50">Manejam core</p>
                </div>
                <ConvergenceTrack direction="right" />
                <div className="w-full md:flex-1">
                  <WorldCluster
                    title="Business world"
                    caption="Stock, sales and money"
                    items={["Inventory", "Point of sale", "Purchases & suppliers", "Finance"]}
                  />
                </div>
              </div>
            </ScrollReveal>
          </div>

          <ScrollReveal delay={0.25}>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-3 border-y border-white/10 py-5">
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/40">Shared by every module</span>
              {sharedSignals.map(({ icon: Icon, label }) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-2 rounded-full border border-[#2bb5aa]/30 bg-[#2bb5aa]/10 px-4 py-1.5 text-[13px] font-medium text-[#7fe0d8]"
                >
                  <Icon className="size-3.5" />
                  {label}
                </span>
              ))}
            </div>
          </ScrollReveal>
        </div>

        <div className="relative border-t border-white/10 px-6 py-10 sm:px-10">
          <div className="mb-8 flex flex-col gap-5 border-b border-white/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-[#2bb5aa]">Module system</p>
              <h3 className="font-display mt-3 max-w-xl text-balance text-3xl font-semibold leading-[1.05] tracking-tight text-white sm:text-4xl">
                One workspace. <span className="text-[#f2b33d]">Three operating layers.</span>
              </h3>
            </div>
            <p className="max-w-sm text-sm leading-6 text-white/50">
              Each module keeps its own workflow while sharing the same people, payments and reporting engine.
            </p>
          </div>

          <div className="space-y-4">
            {moduleGroups.map((module, moduleIndex) => (
              <ScrollReveal key={module.title} delay={moduleIndex * 0.08}>
                <article className="grid overflow-hidden rounded-2xl border border-white/10 bg-[#0d1a33] lg:grid-cols-[minmax(17rem,0.72fr)_minmax(0,1.28fr)]">
                  <div className={cn("relative flex flex-col overflow-hidden p-6 sm:p-7", module.panelClass)}>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-4 -top-10 select-none font-display text-[7rem] font-bold leading-none opacity-[0.08] sm:text-[9rem]"
                    >
                      {module.index}
                    </div>
                    <div className="relative flex items-center justify-between gap-4">
                      <span className="font-mono text-[10px] font-medium uppercase tracking-[0.22em] opacity-60">
                        Module {module.index}
                      </span>
                      <span className="font-mono text-[10px] font-medium uppercase tracking-[0.22em] opacity-45">
                        04 capabilities
                      </span>
                    </div>
                    <div className="relative mt-auto pt-12">
                      <h4 className="max-w-[15rem] font-display text-3xl font-semibold leading-[1.05] tracking-tight sm:text-4xl">
                        {module.title}
                      </h4>
                      <p className="mt-3 max-w-[15rem] text-sm leading-6 opacity-70">{module.caption}</p>
                    </div>
                  </div>
                  <div className="grid gap-px border-t border-white/10 bg-white/10 sm:grid-cols-2 lg:border-l lg:border-t-0">
                    {module.features.map(({ icon: Icon, title, text }, featureIndex) => (
                      <div key={title} className="bg-[#0d1a33] p-5 sm:p-6">
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md border border-[#2bb5aa]/25 bg-[#2bb5aa]/10 font-mono text-[10px] font-semibold text-[#7fe0d8]">
                            {String(featureIndex + 1).padStart(2, "0")}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <Icon className="size-4 shrink-0 text-[#2bb5aa]" />
                              <h5 className="text-sm font-semibold leading-snug text-white">{title}</h5>
                            </div>
                            <p className="mt-2 text-[13px] leading-relaxed text-white/55">{text}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function HowItWorks() {
  return (
    <section id="how-it-works" className="px-5 py-16 sm:py-24">
      <div className="mx-auto max-w-6xl overflow-hidden rounded-[2rem] border bg-card shadow-sm shadow-primary/5">
        <div className="grid lg:grid-cols-[minmax(19rem,0.82fr)_minmax(0,1.18fr)]">
          <ScrollReveal className="relative isolate overflow-hidden bg-[#0b1730] px-6 py-10 text-white sm:px-8 lg:px-10 lg:py-14">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <div className="absolute inset-0 bg-[linear-gradient(145deg,rgba(255,255,255,0.09),transparent_36%),linear-gradient(to_top,rgba(21,154,145,0.18),transparent_52%)]" />
              <div
                className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.055)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.055)_1px,transparent_1px)] bg-[size:44px_44px]"
                style={{
                  maskImage: "linear-gradient(to bottom, black 0%, transparent 78%)",
                  WebkitMaskImage: "linear-gradient(to bottom, black 0%, transparent 78%)",
                }}
              />
              <div className="absolute -right-20 -top-24 size-72 rounded-full border border-white/10" />
              <div className="absolute -right-8 top-20 size-36 rounded-full border border-brand/30" />
            </div>
            <div className="relative">
              <div className="flex items-center justify-between gap-4">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-white/55">How Manejam works</p>
                <span className="font-mono text-[11px] text-white/35">03 stages</span>
              </div>
              <h2 className="font-display mt-6 max-w-md text-balance text-4xl font-medium leading-[1.08] tracking-tight sm:text-5xl">
                From setup to everyday control.
              </h2>
              <p className="mt-5 max-w-md text-sm leading-7 text-white/65 sm:text-base">
                Manejam gets your workspace ready quickly, then keeps people, records and reports connected as your
                organization grows.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/sign-up"
                  className={cn(buttonVariants({ size: "lg" }), "h-11 rounded-full bg-white px-5 text-[#0b1730] hover:bg-white/90")}
                >
                  Start your setup <ArrowRight className="size-4" />
                </Link>
                <a
                  href="#pricing"
                  className="inline-flex h-11 items-center justify-center rounded-full px-4 text-sm font-medium text-white/70 transition-colors hover:bg-white/10 hover:text-white"
                >
                  See pricing
                </a>
              </div>
              <div className="mt-10 grid grid-cols-3 divide-x divide-white/10 border-y border-white/10 py-5">
                {[["03", "guided stages"], ["11", "team roles"], ["1", "shared workspace"]].map(([value, label]) => (
                  <div key={label} className="px-3 first:pl-0 last:pr-0">
                    <p className="font-display text-2xl font-semibold text-white">{value}</p>
                    <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-white/50">{label}</p>
                  </div>
                ))}
              </div>
            </div>
          </ScrollReveal>

          <div className="bg-card px-6 py-8 sm:px-8 lg:px-10 lg:py-10">
            <div className="flex items-end justify-between gap-6 border-b border-border pb-5">
              <div>
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-brand">Implementation path</p>
                <p className="mt-2 text-sm text-muted-foreground">Three stages from signup to daily operations.</p>
              </div>
              <p className="font-display text-4xl font-medium leading-none tracking-tight text-primary/15">03</p>
            </div>

            <div className="divide-y divide-border">
              {steps.map((step, index) => (
                <ScrollReveal key={step.n} delay={index * 0.08} className="group">
                  <article className="grid gap-5 py-7 sm:grid-cols-[6.5rem_minmax(0,1fr)] sm:gap-8">
                    <div className="flex items-start gap-4 sm:flex-col sm:items-start sm:gap-2">
                      <span className="font-display text-5xl font-medium leading-none tracking-tight text-primary/15 transition-colors duration-300 group-hover:text-brand sm:text-6xl">
                        {step.n}
                      </span>
                      <span className="rounded-full border border-border bg-background px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                        {step.phase}
                      </span>
                    </div>
                    <div className="max-w-xl pt-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                        <h3 className="text-xl font-semibold tracking-tight text-primary">{step.title}</h3>
                        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                          {step.n} / 03
                        </span>
                      </div>
                      <p className="mt-3 max-w-lg text-sm leading-7 text-muted-foreground sm:text-base">{step.text}</p>
                      <ul className="mt-5 flex flex-wrap gap-2">
                        {step.outputs.map((output) => (
                          <li
                            key={output}
                            className="rounded-full border border-border bg-background/80 px-3 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors duration-300 group-hover:border-brand/35 group-hover:text-foreground"
                          >
                            {output}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </article>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </div>

        <div className="border-t bg-background/70">
          <div className="grid gap-8 px-6 py-8 sm:px-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:px-10 lg:py-10">
            <ScrollReveal>
              <div>
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-brand">Why it stays manageable</p>
                <h3 className="mt-3 font-display text-2xl font-semibold tracking-tight text-primary">Control without the clutter.</h3>
              </div>
            </ScrollReveal>
            <div className="grid gap-6 sm:grid-cols-3">
              {benefits.map(({ icon: Icon, title, text }, i) => (
                <ScrollReveal
                  key={title}
                  delay={0.1 + i * 0.08}
                  className={cn("border-t border-border pt-5 sm:border-t-0 sm:pt-0", i > 0 && "sm:border-l sm:border-border sm:pl-5")}
                >
                  <div className="flex gap-3">
                    <div className="grid size-9 shrink-0 place-items-center rounded-md bg-accent text-accent-foreground">
                      <Icon className="size-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-primary">{title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
                    </div>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Pricing({ plans }: { plans: PricingPlan[] }) {
  const currency = plans[0]?.currency ?? "XAF";

  return (
    <section id="pricing" className="border-y bg-background py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5">
        <ScrollReveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-brand">Pricing</p>
            <h2 className="font-display mt-4 text-balance text-4xl font-semibold tracking-tight text-primary sm:text-5xl">
              Simple, scalable pricing
            </h2>
            <p className="mt-4 text-pretty text-base leading-7 text-muted-foreground">
              Start with a free trial. Upgrade as you grow — every plan includes the modules your team needs today.
            </p>
          </div>
        </ScrollReveal>

        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:items-stretch">
          {plans.map((p, i) => {
            const featured = p.code === "PRO";
            const dark = featured;
            return (
              <ScrollReveal key={p.code} delay={i * 0.08} className="h-full">
                <article
                  className={cn(
                    "relative flex h-full flex-col rounded-2xl border p-7 transition-shadow duration-300",
                    dark
                      ? "border-transparent bg-[#0b1730] text-white shadow-xl shadow-primary/10"
                      : "border-border bg-card text-primary",
                  )}
                >
                  {featured && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-white shadow-sm">
                      Most popular
                    </span>
                  )}

                  <header>
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className={cn("font-display text-xl font-semibold tracking-tight", dark ? "text-white" : "text-primary")}>
                        {p.name}
                      </h3>
                      <span className={cn("font-mono text-[10px] font-medium uppercase tracking-[0.18em]", dark ? "text-[#7fe0d8]" : "text-brand")}>
                        {String(i + 1).padStart(2, "0")}
                      </span>
                    </div>
                    <p className={cn("mt-2 min-h-10 text-sm leading-6", dark ? "text-white/55" : "text-muted-foreground")}>
                      {p.description}
                    </p>
                  </header>

                  <div className={cn("mt-6 flex items-baseline gap-1.5 whitespace-nowrap border-y py-5", dark ? "border-white/10" : "border-border")}>
                    {p.priceMonthly > 0 ? (
                      <>
                        <span className="font-display text-3xl font-semibold tracking-tight">
                          {formatMoney(p.priceMonthly, p.currency)}
                        </span>
                        <span className={cn("text-sm", dark ? "text-white/50" : "text-muted-foreground")}>/ month</span>
                      </>
                    ) : (
                      <span className="font-display text-3xl font-semibold tracking-tight">Custom</span>
                    )}
                  </div>

                  <ul className="mt-6 flex-1 space-y-3">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5 text-sm leading-6">
                        <span
                          className={cn(
                            "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full",
                            dark ? "bg-[#2bb5aa]/15 text-[#7fe0d8]" : "bg-brand/10 text-brand",
                          )}
                        >
                          <Check className="size-3" strokeWidth={3} />
                        </span>
                        <span className={dark ? "text-white/75" : "text-foreground/80"}>{f}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    href="/sign-up"
                    className={cn(
                      buttonVariants({ variant: featured ? "default" : "outline", size: "lg" }),
                      "mt-7 h-11 w-full",
                      featured && "bg-brand hover:bg-brand/90",
                    )}
                  >
                    {p.priceMonthly > 0 ? "Start free trial" : "Contact us"}
                  </Link>
                </article>
              </ScrollReveal>
            );
          })}
        </div>

        <ScrollReveal delay={0.3}>
          <div className="mt-12 flex flex-col items-center justify-center gap-x-8 gap-y-3 border-t pt-8 text-center text-sm text-muted-foreground sm:flex-row sm:text-left">
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="size-4 text-brand" />
              14-day free trial on every plan
            </span>
            <span className="inline-flex items-center gap-2">
              <Check className="size-4 text-brand" />
              No credit card required
            </span>
            <span className="inline-flex items-center gap-2">
              <Check className="size-4 text-brand" />
              Upgrade or cancel anytime
            </span>
            <span className="font-mono text-xs text-muted-foreground/70">Prices in {currency}, billed monthly</span>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

export function Faq() {
  return (
    <section id="faq" className="px-5 py-20 sm:py-28">
      <div className="relative mx-auto grid max-w-6xl gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
        <ScrollReveal className="lg:sticky lg:top-24 lg:self-start">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-[#2bb5aa]">
              Questions, answered
            </p>
            <h2 className="font-display mt-5 max-w-md text-balance text-4xl font-semibold leading-[1.05] tracking-tight text-primary sm:text-5xl">
              Still wondering? <span className="text-brand">Ask us.</span>
            </h2>
            <p className="mt-5 max-w-sm text-pretty text-[15px] leading-7 text-muted-foreground">
              Everything you need to know before you start — workspaces, payments, plans and languages.
            </p>
            <div className="mt-8 flex flex-wrap gap-2">
              {["Workspaces", "Payments", "Voting", "Billing", "Languages"].map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground"
                >
                  {tag}
                </span>
              ))}
            </div>
            <a
              href="mailto:support@manejam.app"
              className="mt-8 inline-flex items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              Can&apos;t find it? Talk to us <ArrowRight className="size-4" />
            </a>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={0.15}>
          <Accordion className="gap-3">
            {faqs.map((f, i) => (
              <AccordionItem
                key={f.q}
                value={f.q}
                className="overflow-hidden rounded-2xl border border-border bg-card px-5 transition-colors data-[open]:border-[#2bb5aa]/50 data-[open]:bg-white sm:px-6"
              >
                <AccordionTrigger className="group py-5 text-left">
                  <span className="flex items-center gap-4">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-border bg-background text-[#2bb5aa] transition-colors group-data-[open]/accordion-trigger:border-[#2bb5aa]/40 group-data-[open]/accordion-trigger:bg-[#2bb5aa]/10">
                      <f.icon className="size-4" />
                    </span>
                    <span className="flex items-baseline gap-3">
                      <span className="font-mono text-[11px] font-medium text-muted-foreground/60">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="text-[15px] font-semibold tracking-tight text-primary">{f.q}</span>
                    </span>
                  </span>
                </AccordionTrigger>
                <AccordionContent>
                  <p className="pb-5 pl-[52px] pr-2 text-[15px] leading-7 text-muted-foreground">{f.a}</p>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </ScrollReveal>
      </div>
    </section>
  );
}

const finalCtaModules = [
  { icon: GraduationCap, title: "School management", text: "Students, attendance, exams, fees and reports." },
  { icon: Boxes, title: "Business management", text: "Inventory, POS, purchases, suppliers and finance." },
  { icon: Vote, title: "Voting & polls", text: "Elections, invites, secret ballots and live results." },
] as const;

export function FinalCta() {
  return (
    <section className="px-5 pb-20 sm:pb-24">
      <ScrollReveal>
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] border border-white/10 bg-[#0b1730] text-white shadow-xl shadow-primary/10">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute inset-0 bg-[radial-gradient(42rem_28rem_at_85%_-10%,rgba(43,181,170,0.18),transparent_62%),radial-gradient(34rem_24rem_at_-10%_110%,rgba(21,154,145,0.12),transparent_60%)]" />
            <div
              className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:48px_48px]"
              style={{
                maskImage: "linear-gradient(to bottom, black 0%, transparent 72%)",
                WebkitMaskImage: "linear-gradient(to bottom, black 0%, transparent 72%)",
              }}
            />
            <div className="absolute -right-20 -top-24 size-72 rounded-full border border-white/10" />
            <div className="absolute -right-8 top-24 size-36 rounded-full border border-[#2bb5aa]/20" />
          </div>

          <div className="relative grid gap-10 px-6 py-12 sm:px-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-14 lg:px-14 lg:py-16">
            <div className="max-w-xl lg:pt-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-[#7fe0d8]">
                <span className="size-1.5 rounded-full bg-[#2bb5aa] shadow-[0_0_12px_rgba(43,181,170,0.8)]" />
                Workspace setup
              </div>
              <h2 className="font-display mt-6 max-w-lg text-balance text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
                Bring your whole organization into <span className="text-[#7fe0d8]">one place.</span>
              </h2>
              <p className="mt-5 max-w-md text-pretty text-base leading-7 text-white/60 sm:text-lg">
                Create your workspace in minutes. No credit card required to start your trial.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/sign-up"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "h-11 rounded-full bg-[#2bb5aa] px-6 text-[#06231f] hover:bg-[#4ed0c5]",
                  )}
                >
                  Get Started <ArrowRight className="ml-1 size-4" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex h-11 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] px-6 text-sm font-medium text-white/75 transition-colors hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
                >
                  See how it works
                </a>
              </div>
            </div>

            <div className="relative">
              <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0d1a33]/95">
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#2bb5aa]/80 to-transparent" />
                <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-5 sm:px-6">
                  <div>
                    <p className="font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-[#7fe0d8]">
                      Workspace overview
                    </p>
                    <h3 className="font-display mt-2 text-2xl font-semibold tracking-tight">Start with what you need.</h3>
                  </div>
                  <span className="mt-1 inline-flex shrink-0 items-center gap-2 rounded-full border border-[#2bb5aa]/25 bg-[#2bb5aa]/10 px-3 py-1 text-[11px] font-medium text-[#7fe0d8]">
                    <span className="size-1.5 rounded-full bg-[#2bb5aa]" />
                    Free to start
                  </span>
                </div>

                <ul className="divide-y divide-white/10">
                  {finalCtaModules.map(({ icon: Icon, title, text }, index) => (
                    <li
                      key={title}
                      className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-white/[0.03] sm:px-6"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#2bb5aa]/20 bg-[#2bb5aa]/10 text-[#7fe0d8] transition-colors group-hover:border-[#2bb5aa]/40 group-hover:bg-[#2bb5aa]/15">
                        <Icon className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-3">
                          <h4 className="text-sm font-semibold text-white">{title}</h4>
                          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/30">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-5 text-white/50 sm:text-[13px] sm:leading-6">{text}</p>
                      </div>
                      <Check className="size-4 shrink-0 text-[#2bb5aa]" strokeWidth={2.5} />
                    </li>
                  ))}
                </ul>

                <div className="grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 bg-white/[0.02]">
                  {[
                    ["11", "team roles"],
                    ["3", "operating layers"],
                    ["1", "source of truth"],
                  ].map(([value, label]) => (
                    <div key={label} className="px-3 py-4 text-center sm:px-5">
                      <p className="font-display text-xl font-semibold text-white">{value}</p>
                      <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.16em] text-white/40 sm:text-[10px]">
                        {label}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </ScrollReveal>
    </section>
  );
}
