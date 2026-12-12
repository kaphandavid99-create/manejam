"use client";

import { X, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ImageModalProps {
  imageUrl: string | null;
  name: string;
  isOpen: boolean;
  onClose: () => void;
}

export function ImageModal({ imageUrl, name, isOpen, onClose }: ImageModalProps) {
  if (!isOpen || !imageUrl) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
    >
      <div className="relative max-h-[90vh] max-w-[90vw]" onClick={(e) => e.stopPropagation()}>
        <Button
          size="icon"
          variant="ghost"
          className="absolute -right-12 top-0 text-white hover:text-white"
          onClick={onClose}
        >
          <X className="size-6" />
        </Button>
        <img
          src={imageUrl}
          alt={name}
          className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain"
        />
        <p className="mt-2 text-center text-white">{name}</p>
      </div>
    </div>
  );
}
