"use client";

import { Share2, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";

interface ShareButtonsProps {
  eventTitle: string;
  eventSlug: string;
}

export function ShareButtons({ eventTitle, eventSlug }: ShareButtonsProps) {
  const [copied, setCopied] = useState(false);
  const url = typeof window !== "undefined" ? `${window.location.origin}/vote/${eventSlug}` : "";

  const shareText = `Vote in "${eventTitle}"! Make your voice count.`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shareOnTwitter = () => {
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(url)}`;
    window.open(twitterUrl, "_blank");
  };

  const shareOnFacebook = () => {
    const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
    window.open(facebookUrl, "_blank");
  };

  const shareOnWhatsApp = () => {
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(`${shareText} ${url}`)}`;
    window.open(whatsappUrl, "_blank");
  };

  const shareOnLinkedIn = () => {
    const linkedinUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
    window.open(linkedinUrl, "_blank");
  };

  return (
    <div className="space-y-3 rounded-2xl border bg-card p-5">
      <h2 className="flex items-center gap-2 font-semibold">
        <Share2 className="size-4" />
        Share this vote
      </h2>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={shareOnTwitter}
          className="flex-1 sm:flex-none"
        >
          Twitter
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={shareOnFacebook}
          className="flex-1 sm:flex-none"
        >
          Facebook
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={shareOnWhatsApp}
          className="flex-1 sm:flex-none"
        >
          WhatsApp
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={shareOnLinkedIn}
          className="flex-1 sm:flex-none"
        >
          LinkedIn
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={handleCopy}
          className="flex-1 sm:flex-none"
        >
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copied ? "Copied!" : "Copy link"}
        </Button>
      </div>
    </div>
  );
}
