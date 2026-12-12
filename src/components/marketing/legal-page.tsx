import Link from "next/link";
import { SiteFooter, SiteHeader } from "./site-chrome";

export type LegalSection = {
  id: string;
  title: string;
  paragraphs?: string[];
  items?: string[];
};

export function LegalPage({
  eyebrow,
  title,
  intro,
  sections,
  updatedAt,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  sections: LegalSection[];
  updatedAt: string;
}) {
  return (
    <>
      <SiteHeader />
      <main className="flex-1 pt-28 sm:pt-32">
        <div className="mx-auto max-w-6xl px-5 pb-24">
          <div className="max-w-3xl">
            <p className="flex items-center gap-3 font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
              <span className="h-px w-8 bg-brand" />
              {eyebrow}
            </p>
            <h1 className="font-display mt-5 text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
              {title}
            </h1>
            <p className="mt-4 text-sm text-muted-foreground">Last updated: {updatedAt}</p>
            <p className="mt-6 text-base leading-7 text-muted-foreground">{intro}</p>
          </div>

          <div className="mt-14 grid gap-12 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
            <aside className="hidden lg:block">
              <nav className="sticky top-28 rounded-2xl border bg-card p-5">
                <p className="font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
                  On this page
                </p>
                <ul className="mt-4 space-y-1">
                  {sections.map((s, i) => (
                    <li key={s.id}>
                      <a
                        href={`#${s.id}`}
                        className="group flex items-baseline gap-2.5 rounded-lg px-2 py-1.5 text-[13px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                      >
                        <span className="font-mono text-[10px] text-muted-foreground/60 transition-colors group-hover:text-brand">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        {s.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </aside>

            <div className="space-y-12">
              {sections.map((s, i) => (
                <section key={s.id} id={s.id} className="scroll-mt-28">
                  <div className="flex items-baseline gap-4 border-b border-border/60 pb-4">
                    <span className="font-mono text-xs font-medium text-brand">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <h2 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">{s.title}</h2>
                  </div>
                  <div className="mt-5 space-y-4">
                    {s.paragraphs?.map((p, j) => (
                      <p key={j} className="text-[15px] leading-7 text-muted-foreground">
                        {p}
                      </p>
                    ))}
                    {s.items && (
                      <ul className="space-y-2.5">
                        {s.items.map((item, j) => (
                          <li key={j} className="flex gap-3 text-[15px] leading-7 text-muted-foreground">
                            <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-brand" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </section>
              ))}
            </div>
          </div>

          <div className="mt-20 rounded-2xl border bg-card p-8 text-center">
            <h2 className="font-display text-xl font-semibold tracking-tight">Questions about these terms?</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              Reach out through the Help center in your dashboard and our team will get back to you.
            </p>
            <Link
              href="/help"
              className="mt-5 inline-flex h-10 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Visit help center
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
