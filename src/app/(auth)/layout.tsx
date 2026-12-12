import { AuthHero } from "@/components/auth/auth-hero";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <AuthHero />
      <main className="auth-slide-in-right relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-background via-background to-primary/[0.04] p-6">
        <div className="auth-fade-in w-full" style={{ animationDelay: "0.45s" }}>
          {children}
        </div>
      </main>
    </div>
  );
}
