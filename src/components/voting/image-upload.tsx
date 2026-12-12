"use client";

import { useRef, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** Uploads an image to R2 via /api/org/upload and reports the public URL. */
export function ImageUploadField({ kind, value, onChange, placeholder }: {
  kind: string; value: string; onChange: (url: string) => void; placeholder?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();

  const upload = (file: File) => {
    if (file.size > 2 * 1024 * 1024) { toast.error("Image must be under 2 MB"); return; }
    start(async () => {
      const fd = new FormData();
      fd.set("file", file);
      fd.set("kind", kind);
      const res = await fetch("/api/org/upload", { method: "POST", body: fd });
      const data = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!res.ok || !data?.url) { toast.error(data?.error ?? "Upload failed"); return; }
      onChange(data.url);
      toast.success("Image uploaded");
    });
  };

  return (
    <div className="flex gap-2">
      <input
        ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }}
      />
      <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => inputRef.current?.click()}>
        {pending ? "Uploading…" : "Upload"}
      </Button>
      {value && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="" className="size-9 rounded-lg border object-cover" />
      )}
      <input
        value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder ?? "https://…"}
        className="h-9 min-w-0 flex-1 rounded-lg border bg-transparent px-3 text-sm"
      />
    </div>
  );
}
