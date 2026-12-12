"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function ImageUploader({ kind, entityId, current, label }: { kind: "logo" | "student" | "product"; entityId?: string; current?: string | null; label: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState(current ?? null);
  const router = useRouter();

  async function upload(file: File) {
    setBusy(true);
    try {
      const body = new FormData();
      body.set("file", file); body.set("kind", kind); if (entityId) body.set("entityId", entityId);
      const res = await fetch("/api/org/upload", { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(data.error ?? "Upload failed"); return; }
      setUrl(data.url);
      toast.success("Image uploaded");
      router.refresh();
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="flex items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt={label} className="size-16 rounded-lg border object-cover" /> : <div className="flex size-16 items-center justify-center rounded-lg border border-dashed text-xs text-muted-foreground">None</div>}
      <div>
        <p className="text-sm font-medium">{label}</p>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); }} />
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => input.current?.click()}>{busy ? "Uploading…" : "Choose image"}</Button>
        <p className="mt-1 text-xs text-muted-foreground">JPEG, PNG or WebP, up to 2 MB.</p>
      </div>
    </div>
  );
}
