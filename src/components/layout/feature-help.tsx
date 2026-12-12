"use client";

import { useState } from "react";
import { HelpCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export type FeatureHelp = {
  title: string;
  description: string;
  tips?: string[];
  keyFeatures?: string[];
};

export function FeatureHelpTrigger({ feature }: { feature: FeatureHelp }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="h-6 w-6 p-0"
        onClick={() => setOpen(true)}
        title="Learn about this feature"
      >
        <HelpCircle className="size-4" />
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-w-md rounded-lg bg-background p-6 shadow-lg">
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h2 className="text-lg font-semibold">{feature.title}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{feature.description}</p>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="ml-2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-5" />
              </button>
            </div>

            {feature.keyFeatures && feature.keyFeatures.length > 0 && (
              <div className="mb-4">
                <p className="mb-2 text-sm font-medium">Key Features:</p>
                <ul className="space-y-1 text-sm text-muted-foreground">
                  {feature.keyFeatures.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <span className="mt-1 size-1.5 rounded-full bg-primary flex-shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {feature.tips && feature.tips.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-medium">Tips & Best Practices:</p>
                <ul className="space-y-1 text-sm text-muted-foreground">
                  {feature.tips.map((tip) => (
                    <li key={tip} className="flex items-start gap-2">
                      <span className="mt-1 size-1 rounded-full bg-brand flex-shrink-0" />
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <Button
              onClick={() => setOpen(false)}
              className="mt-6 w-full"
            >
              Got it
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
