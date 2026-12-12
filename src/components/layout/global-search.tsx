"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";

type Hit = { type: string; label: string; sub: string; href: string };

export function GlobalSearch() {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/org/search?q=${encodeURIComponent(term)}`, { signal: ctl.signal });
        if (res.ok) setHits((await res.json()).results);
      } catch { /* aborted */ }
    }, 250);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div ref={box} className="relative hidden w-56 md:block lg:w-72">
      <Input placeholder="Search…" value={q} onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true); }} className="h-8" />
      {open && q.trim().length >= 2 && (
        <div className="absolute left-0 right-0 z-50 mt-1 max-h-96 overflow-auto rounded-xl border bg-popover p-1 text-sm shadow-lg">
          {hits.length === 0 ? <p className="px-3 py-4 text-center text-muted-foreground">No results.</p> : hits.map((h, i) => (
            <Link key={i} href={h.href} onClick={() => { setOpen(false); setQ(""); }} className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 hover:bg-muted">
              <span className="truncate">{h.label}<span className="ml-2 text-xs text-muted-foreground">{h.sub}</span></span>
              <span className="text-[11px] uppercase text-muted-foreground">{h.type}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
