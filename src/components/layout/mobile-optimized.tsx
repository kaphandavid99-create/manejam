"use client";

import { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function MobileOptimizedContainer({ children, className }: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn(
      "w-full",
      "px-3 sm:px-4 md:px-6 lg:px-8", // Responsive padding
      "py-4 sm:py-6 md:py-8", // Responsive vertical padding
      className
    )}>
      {children}
    </div>
  );
}

export function ResponsiveGrid({ children, columns = "auto-fit", className }: {
  children: ReactNode;
  columns?: "auto-fit" | "auto-fill" | number;
  className?: string;
}) {
  const colValue = typeof columns === "number" ? `repeat(${columns}, minmax(0, 1fr))` : `repeat(auto-fit, minmax(300px, 1fr))`;

  return (
    <div
      className={cn("gap-4", className)}
      style={{
        display: "grid",
        gridTemplateColumns: colValue,
      }}
    >
      {children}
    </div>
  );
}

export function MobileSheet({ title, children, open, onClose }: {
  title: string;
  children: ReactNode;
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/50 md:hidden"
        onClick={onClose}
      />
      {/* Sheet */}
      <div className="fixed inset-x-0 bottom-0 z-50 rounded-t-2xl bg-background p-4 md:hidden">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="p-2">
            ✕
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto">{children}</div>
      </div>
    </>
  );
}
