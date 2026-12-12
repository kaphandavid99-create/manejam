"use client";

import dynamic from "next/dynamic";
import { Check } from "lucide-react";
import { Logo } from "@/components/layout/logo";

const AuthScene = dynamic(() => import("./auth-scene").then((m) => m.AuthScene), { ssr: false });

const features = [
  "Classrooms, stock, sales and payroll in one workspace",
  "Every organisation's data fully isolated",
  "Real-time sync across every device",
];

export function AuthHero() {
  return (
    <aside className="auth-slide-in-left relative hidden flex-col justify-between overflow-hidden bg-primary p-10 text-primary-foreground lg:flex">
      <AuthScene />

      <div className="auth-fade-in relative z-10" style={{ animationDelay: "0.45s" }}>
        <Logo className="text-primary-foreground" />
      </div>

      <div className="auth-fade-in relative z-10 max-w-md space-y-6" style={{ animationDelay: "0.55s" }}>
        <h2 className="text-3xl font-semibold leading-tight tracking-tight">
          One workspace for your classrooms, counters and teams.
        </h2>
        <p className="text-sm leading-relaxed text-primary-foreground/70">
          Students, fees, stock, sales and payroll — organised, isolated per
          organization, and always in sync.
        </p>
        <ul className="space-y-2.5 pt-2">
          {features.map((feature) => (
            <li
              key={feature}
              className="flex items-center gap-2.5 text-sm text-primary-foreground/80"
            >
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary-foreground/10">
                <Check className="size-3 text-[#7fe0d8]" strokeWidth={3} />
              </span>
              {feature}
            </li>
          ))}
        </ul>
      </div>

      <p
        className="auth-fade-in relative z-10 text-xs text-primary-foreground/50"
        style={{ animationDelay: "0.65s" }}
      >
        © {new Date().getFullYear()} Manejam
      </p>
    </aside>
  );
}
