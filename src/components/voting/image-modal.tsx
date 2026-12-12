"use client";

import { X } from "lucide-react";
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
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
      onClick={onClose}
      onTouchEnd={onClose}
    >
      <div 
        className="relative max-h-[90vh] max-w-[90vw]" 
        onClick={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
      >
        <Button
          size="icon"
          variant="ghost"
          className="absolute -top-12 -right-2 sm:-right-12 text-white hover:text-white bg-black/50 hover:bg-black/70 z-10"
          onClick={onClose}
          onTouchEnd={onClose}
        >
          <X className="size-6" />
        </Button>
        <img
          src={imageUrl}
          alt={name}
          className="max-h-[85vh] max-w-[90vw] rounded-lg object-contain"
          onClick={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
        />
        <p className="mt-3 text-center text-white text-base sm:text-lg font-medium">{name}</p>
      </div>
    </div>
  );
}
