"use client";

import { useState } from "react";
import { ZoomIn } from "lucide-react";
import { ImageModal } from "./image-modal";

interface CandidateCardProps {
  name: string;
  tagline: string | null;
  photoUrl: string | null;
  bio: string | null;
}

export function CandidateCard({ name, tagline, photoUrl, bio }: CandidateCardProps) {
  const [modalImage, setModalImage] = useState<{ url: string; name: string } | null>(null);

  return (
    <>
      <div className="rounded-2xl border bg-card p-4">
        <div className="flex items-center gap-3">
          <div className="relative">
            {photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img 
                src={photoUrl} 
                alt="" 
                className="size-12 rounded-full object-cover cursor-pointer hover:opacity-80 transition-opacity"
                onClick={() => setModalImage({ url: photoUrl, name })}
                onTouchEnd={() => setModalImage({ url: photoUrl, name })}
              />
            ) : (
              <div className="grid size-12 place-items-center rounded-full bg-muted font-semibold">
                {name.slice(0, 1)}
              </div>
            )}
            {photoUrl && (
              <button
                type="button"
                onClick={() => setModalImage({ url: photoUrl, name })}
                onTouchEnd={() => setModalImage({ url: photoUrl, name })}
                className="absolute -bottom-1 -right-1 rounded-full bg-background p-1 shadow-sm hover:bg-muted"
              >
                <ZoomIn className="size-3" />
              </button>
            )}
          </div>
          <div>
            <div className="font-medium">{name}</div>
            {tagline && <div className="text-xs text-muted-foreground">{tagline}</div>}
          </div>
        </div>
        {bio && <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{bio}</p>}
      </div>
      
      <ImageModal
        imageUrl={modalImage?.url ?? null}
        name={modalImage?.name ?? ""}
        isOpen={modalImage !== null}
        onClose={() => setModalImage(null)}
      />
    </>
  );
}
