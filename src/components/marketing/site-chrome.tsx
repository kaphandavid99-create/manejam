"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Menu, X } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FooterScene } from "./lazy-scenes";

const links = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
];

const footerColumns = [
  {
    title: "Product",
    items: links,
  },
  {
    title: "Platform",
    items: [
      { href: "/sign-in", label: "Sign in" },
      { href: "/sign-up", label: "Create account" },
      { href: "/dashboard", label: "Open app" },
      { href: "/help", label: "Help center" },
    ],
  },
  {
    title: "Solutions",
    items: [
      { href: "#features", label: "For schools" },
      { href: "#features", label: "For business" },
      { href: "#pricing", label: "Pricing" },
      { href: "#faq", label: "FAQ" },
    ],
  },
];

function FooterLink({ href, label }: { href: string; label: string }) {
  const className =
    "group inline-flex items-center gap-1.5 text-sm font-medium text-white/75 transition-all duration-300 hover:translate-x-0.5 hover:text-white";
  const content = (
    <>
      <span className="relative">
        {label}
        <span className="absolute -bottom-1 left-0 h-px w-full origin-left scale-x-0 bg-gradient-to-r from-[#52d98b] via-[#52d98b]/60 to-transparent transition-transform duration-300 ease-out group-hover:scale-x-100" />
      </span>
      <ArrowRight className="size-3.5 -translate-x-1.5 text-[#52d98b] opacity-0 transition-all duration-300 ease-out group-hover:translate-x-0 group-hover:opacity-100" />
    </>
  );

  if (href.startsWith("/")) {
    return (
      <Link href={href} className={className}>
        {content}
      </Link>
    );
  }

  return (
    <a href={href} className={className}>
      {content}
    </a>
  );
}

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const sections = links
      .map((l) => document.getElementById(l.href.slice(1)))
      .filter((el): el is HTMLElement => el !== null);

    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(`#${entry.target.id}`);
          }
        }
      },
      { rootMargin: "-40% 0px -55% 0px", threshold: 0.1 }
    );

    sections.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, []);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (href.startsWith("#")) {
      const el = document.getElementById(href.slice(1));
      if (el) {
        e.preventDefault();
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        setActiveSection(href);
        setOpen(false);
        return;
      }
    }
    setOpen(false);
  };

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-4 pt-3.5 sm:px-6 sm:pt-4">
      <div className="mx-auto max-w-6xl">
        <div
          className={cn(
            "relative overflow-hidden rounded-full p-px transition-all duration-500",
            scrolled
              ? "bg-gradient-to-r from-brand/80 via-primary/60 to-brand/80 shadow-[0_20px_50px_-15px_rgba(23,43,77,0.25)] dark:shadow-[0_20px_50px_-15px_rgba(0,0,0,0.8)]"
              : "bg-gradient-to-r from-brand/40 via-primary/30 to-brand/40 shadow-[0_10px_40px_-10px_rgba(23,43,77,0.15)] dark:shadow-[0_10px_40px_-10px_rgba(0,0,0,0.5)]"
          )}
        >
          {/* Ambient top sheen */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/20 via-transparent to-transparent dark:from-white/5" />

          <div
            className={cn(
              "relative flex items-center justify-between gap-3 rounded-full px-3.5 backdrop-blur-2xl transition-all duration-500 sm:px-5",
              scrolled ? "h-16 bg-background/85" : "h-[4.25rem] bg-background/65 sm:h-[4.5rem]"
            )}
          >
            {/* Left: Brand Logo */}
            <div className="flex shrink-0 items-center">
              <Logo className="pl-1 [&_img]:h-10 [&_img]:w-auto [&_img]:rounded-lg [&_img]:shadow-sm sm:[&_img]:h-11" />
            </div>

            {/* Center: Navigation Links (Desktop) */}
            <nav className="hidden items-center gap-1 rounded-full border border-border/40 bg-muted/40 p-1 text-sm text-muted-foreground shadow-inner backdrop-blur-md lg:flex">
              {links.map((l) => {
                const isActive = activeSection === l.href;
                return (
                  <a
                    key={l.href}
                    href={l.href}
                    onClick={(e) => handleNavClick(e, l.href)}
                    className={cn(
                      "relative rounded-full px-4 py-1.5 font-medium transition-all duration-300",
                      isActive
                        ? "bg-background text-foreground shadow-sm ring-1 ring-border/60"
                        : "text-muted-foreground hover:bg-background/70 hover:text-foreground"
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="active-nav-indicator"
                        className="absolute inset-0 rounded-full bg-brand/10 dark:bg-brand/20"
                        transition={{ type: "spring", stiffness: 350, damping: 30 }}
                      />
                    )}
                    <span className="relative z-10">{l.label}</span>
                  </a>
                );
              })}
            </nav>

            {/* Right: Actions */}
            <div className="flex items-center gap-2">
              <Link
                href="/sign-in"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "hidden rounded-full px-4 text-sm font-medium transition-all duration-300 hover:bg-muted sm:inline-flex"
                )}
              >
                Sign in
              </Link>

              <Link
                href="/sign-up"
                className={cn(
                  buttonVariants({ size: "sm" }),
                  "hidden items-center gap-1.5 rounded-full bg-gradient-to-r from-brand to-brand/90 px-4 text-sm font-semibold text-white shadow-md shadow-brand/25 transition-all duration-300 hover:shadow-lg hover:shadow-brand/35 hover:brightness-110 sm:inline-flex"
                )}
              >
                Get Started
                <ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
              </Link>

              <div className="hidden sm:block">
                <ThemeToggle />
              </div>

              <button
                type="button"
                aria-label="Toggle menu"
                aria-expanded={open}
                onClick={() => setOpen((v) => !v)}
                className={cn(
                  "grid size-9 place-items-center rounded-full border border-border/50 bg-background/60 text-foreground shadow-sm transition-all duration-300 hover:scale-105 hover:bg-muted lg:hidden",
                  open && "rotate-90 bg-muted"
                )}
              >
                {open ? <X className="size-4" /> : <Menu className="size-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu Drawer */}
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="mt-2.5 overflow-hidden rounded-3xl border border-border/60 bg-background/95 p-3 shadow-2xl shadow-primary/15 backdrop-blur-2xl lg:hidden"
            >
              <nav className="flex flex-col gap-1">
                {links.map((l) => {
                  const isActive = activeSection === l.href;
                  return (
                    <a
                      key={l.href}
                      href={l.href}
                      onClick={(e) => handleNavClick(e, l.href)}
                      className={cn(
                        "flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-medium transition-all duration-200",
                        isActive
                          ? "bg-brand/10 text-brand dark:bg-brand/20 dark:text-brand"
                          : "text-foreground/80 hover:bg-muted hover:text-foreground"
                      )}
                    >
                      <span>{l.label}</span>
                      <ArrowRight className={cn("size-4 transition-transform", isActive ? "translate-x-0 opacity-100" : "-translate-x-2 opacity-0")} />
                    </a>
                  );
                })}
              </nav>

              <div className="mt-3 flex items-center gap-2 border-t border-border/50 pt-3">
                <Link
                  href="/sign-in"
                  onClick={() => setOpen(false)}
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "flex-1 justify-center rounded-full text-sm font-medium"
                  )}
                >
                  Sign in
                </Link>
                <Link
                  href="/sign-up"
                  onClick={() => setOpen(false)}
                  className={cn(
                    buttonVariants({ size: "sm" }),
                    "flex-1 justify-center rounded-full bg-gradient-to-r from-brand to-brand/90 text-sm font-semibold text-white shadow-md shadow-brand/25"
                  )}
                >
                  Get Started
                </Link>
                <ThemeToggle />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="relative isolate overflow-hidden border-t border-white/10 bg-[#050807] text-white">
      <FooterScene />
      <div className="relative z-10 mx-auto max-w-6xl px-5">
        <div className="grid gap-14 border-b border-white/10 py-16 sm:py-20 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-20 lg:py-24">
          <div className="max-w-2xl">
            <p className="flex items-center gap-3 font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-white/55">
              <span className="h-px w-8 bg-[#52d98b]" />
              One platform. A clearer picture.
            </p>
            <h2 className="font-display mt-7 text-balance text-5xl font-medium leading-[0.98] tracking-tight sm:text-7xl">
              Bring it all
              <br />
              <span className="text-[#52d98b]">into focus.</span>
            </h2>
            <p className="mt-6 max-w-xl text-sm leading-7 text-white/75 sm:text-base">
              Run your school or business with people, money and records working together in one place.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/sign-up"
                className="inline-flex h-11 items-center justify-center gap-2 bg-[#52d98b] px-5 text-sm font-semibold text-[#04120b] transition-colors hover:bg-[#8bf0bb] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#52d98b]"
              >
                Get started <ArrowRight className="size-4" />
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex h-11 items-center justify-center border border-white/15 px-5 text-sm font-medium text-white/75 transition-colors hover:border-white/30 hover:text-white"
              >
                Open app
              </Link>
            </div>

            <div className="mt-12 grid grid-cols-3 gap-4 border-t border-white/10 pt-5 sm:gap-8">
              {[
                ["People", "Roles, access and accountability"],
                ["Money", "Fees, sales, expenses and balances"],
                ["Records", "Reports, history and audit trail"],
              ].map(([label, text]) => (
                <div key={label}>
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#52d98b]">{label}</p>
                  <p className="mt-2 text-xs leading-5 text-white/50">{text}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid content-start gap-10 sm:grid-cols-3 lg:gap-8">
            {footerColumns.map((column, columnIndex) => (
              <nav key={column.title} aria-label={column.title} className="border-t border-white/10 pt-5 sm:border-t-0 sm:pt-0">
                <div className="flex items-baseline justify-between gap-4">
                  <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-white/45">{column.title}</p>
                  <span className="font-mono text-[10px] text-white/25">{String(columnIndex + 1).padStart(2, "0")}</span>
                </div>
                <ul className="mt-4 space-y-2.5">
                  {column.items.map((item) => (
                    <li key={item.label}>
                      <FooterLink href={item.href} label={item.label} />
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-white/10 py-6 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Logo className="[&_img]:h-9 [&_img]:rounded-md [&_img]:shadow-none" />
            <span className="hidden font-mono text-[11px] uppercase tracking-[0.16em] text-white/45 sm:inline">
              One place to keep things moving.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            {[
              { href: "/sign-in", label: "Sign in" },
              { href: "/sign-up", label: "Create account" },
              { href: "/terms", label: "Terms" },
              { href: "/privacy", label: "Privacy" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group relative text-white/50 transition-colors duration-200 hover:text-white"
              >
                {item.label}
                <span className="absolute -bottom-0.5 left-0 h-px w-full origin-left scale-x-0 bg-[#52d98b] transition-transform duration-300 ease-out group-hover:scale-x-100" />
              </Link>
            ))}
            <p>© {new Date().getFullYear()} Manejam. All rights reserved.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
