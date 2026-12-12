"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { addCandidate, deleteCandidate, updateCandidate, addCategory, deleteCategory } from "@/app/(dashboard)/voting/[id]/actions";
import { ImageUploadField } from "@/components/voting/image-upload";
import type { candidateSchema } from "@/lib/validation/voting";
import type { z } from "zod";

const inputCls = "h-9 rounded-lg border bg-transparent px-3 text-sm";
type CandidateInput = z.input<typeof candidateSchema>;

type Category = { id: string; name: string; description?: string | null };
type Candidate = {
  id: string; name: string; tagline: string | null; photoUrl: string | null; bio: string | null;
  isActive: boolean; categoryId: string | null; category: Category | null;
};

function CandidateForm({ eventId, categories, initial, onDone }: {
  eventId: string; categories: Category[]; initial?: Candidate; onDone: () => void;
}) {
  const [f, setF] = useState<CandidateInput>({
    name: initial?.name ?? "", tagline: initial?.tagline ?? "", photoUrl: initial?.photoUrl ?? "",
    bio: initial?.bio ?? "", categoryId: initial?.categoryId ?? "", isActive: initial?.isActive ?? true,
  });
  const [pending, start] = useTransition();
  const set = <K extends keyof CandidateInput>(k: K, v: CandidateInput[K]) => setF((s) => ({ ...s, [k]: v }));

  const submit = () =>
    start(async () => {
      const r = initial
        ? await updateCandidate(initial.id, eventId, f)
        : await addCandidate(eventId, f);
      if (!r.ok) { toast.error(r.error); return; }
      toast.success(initial ? "Candidate updated" : "Candidate added");
      onDone();
    });

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1"><Label>Name</Label><Input value={f.name} onChange={(e) => set("name", e.target.value)} /></div>
        <div className="space-y-1"><Label>Tagline</Label><Input value={f.tagline ?? ""} onChange={(e) => set("tagline", e.target.value)} placeholder="e.g. Sales champion" /></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label>Category</Label>
          <select className={`${inputCls} w-full`} value={f.categoryId ?? ""} onChange={(e) => set("categoryId", e.target.value)}>
            <option value="">Uncategorized</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="space-y-1"><Label>Photo</Label><ImageUploadField kind="voting" value={f.photoUrl ?? ""} onChange={(v) => set("photoUrl", v)} /></div>
      </div>
      <div className="space-y-1"><Label>Bio</Label><Textarea rows={3} value={f.bio ?? ""} onChange={(e) => set("bio", e.target.value)} /></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(f.isActive)} onChange={(e) => set("isActive", e.target.checked)} /> Active (visible to voters)</label>
      <Button size="sm" onClick={submit} disabled={pending}>{pending ? "Saving…" : initial ? "Save" : "Add candidate"}</Button>
    </div>
  );
}

export function CandidatesManager({ eventId, categories, candidates, canWrite }: {
  eventId: string; categories: Category[]; candidates: Candidate[]; canWrite: boolean;
}) {
  const router = useRouter();
  const [catName, setCatName] = useState("");
  const [pending, start] = useTransition();
  const refresh = () => { router.refresh(); };

  const addCat = () =>
    start(async () => {
      const r = await addCategory(eventId, { name: catName });
      if (!r.ok) { toast.error(r.error); return; }
      setCatName(""); toast.success("Category added"); refresh();
    });

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Candidates ({candidates.length})</h3>
          {canWrite && (
            <Dialog>
              <DialogTrigger render={<Button size="sm" />}>Add candidate</DialogTrigger>
              <DialogContent className="sm:max-w-lg">
                <DialogHeader><DialogTitle>Add candidate</DialogTitle></DialogHeader>
                <CandidateForm eventId={eventId} categories={categories} onDone={refresh} />
              </DialogContent>
            </Dialog>
          )}
        </div>
        {candidates.length === 0 ? (
          <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">No candidates yet.</p>
        ) : (
          <ul className="space-y-2">
            {candidates.map((c) => (
              <li key={c.id} className="flex items-center gap-3 rounded-xl border bg-card p-3">
                {c.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.photoUrl} alt="" className="size-10 rounded-full object-cover" />
                ) : <div className="grid size-10 place-items-center rounded-full bg-muted text-xs font-semibold">{c.name.slice(0, 2).toUpperCase()}</div>}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">{c.name}</span>
                    {!c.isActive && <Badge variant="secondary">inactive</Badge>}
                  </div>
                  <div className="truncate text-xs text-muted-foreground">{c.tagline ?? c.category?.name ?? "Uncategorized"}</div>
                </div>
                {canWrite && (
                  <div className="flex gap-1">
                    <Dialog>
                      <DialogTrigger render={<Button variant="outline" size="sm" />}>Edit</DialogTrigger>
                      <DialogContent className="sm:max-w-lg">
                        <DialogHeader><DialogTitle>Edit candidate</DialogTitle></DialogHeader>
                        <CandidateForm eventId={eventId} categories={categories} initial={c} onDone={refresh} />
                      </DialogContent>
                    </Dialog>
                    <Button variant="ghost" size="sm" disabled={pending}
                      onClick={() => start(async () => {
                        const r = await deleteCandidate(c.id, eventId);
                        if (r.ok) { toast.success("Candidate removed"); refresh(); } else toast.error(r.error);
                      })}>
                      Remove
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold">Categories</h3>
        {canWrite && (
          <div className="flex gap-2">
            <Input value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="New category" className="h-9" />
            <Button size="sm" variant="secondary" onClick={addCat} disabled={pending || !catName.trim()}>Add</Button>
          </div>
        )}
        <ul className="space-y-1.5">
          {categories.map((c) => (
            <li key={c.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
              <span>{c.name}</span>
              {canWrite && (
                <Button variant="ghost" size="sm" disabled={pending}
                  onClick={() => start(async () => {
                    const r = await deleteCategory(c.id, eventId);
                    if (r.ok) { toast.success("Category removed"); refresh(); } else toast.error(r.error);
                  })}>
                  ×
                </Button>
              )}
            </li>
          ))}
          {categories.length === 0 && <li className="text-xs text-muted-foreground">No categories — candidates are uncategorized.</li>}
        </ul>
      </div>
    </div>
  );
}
