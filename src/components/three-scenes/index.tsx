"use client";

import dynamic from "next/dynamic";

const LazySchoolScene = dynamic(() => import("./school-scene").then((m) => m.SchoolScene), { ssr: false });
const LazyBusinessScene = dynamic(() => import("./business-scene").then((m) => m.BusinessScene), { ssr: false });
const LazyVotingScene = dynamic(() => import("./voting-scene").then((m) => m.VotingScene), { ssr: false });

/** Decorative WebGL banner — loaded on demand so `three` stays out of the initial bundle. */
export function SchoolScene({ className }: { className?: string }) {
  return (
    <div className={className ?? "h-44 w-full"} aria-hidden>
      <LazySchoolScene className="h-full w-full" />
    </div>
  );
}

export function BusinessScene({ className }: { className?: string }) {
  return (
    <div className={className ?? "h-44 w-full"} aria-hidden>
      <LazyBusinessScene className="h-full w-full" />
    </div>
  );
}

export function VotingScene({ className }: { className?: string }) {
  return (
    <div className={className ?? "h-44 w-full"} aria-hidden>
      <LazyVotingScene className="h-full w-full" />
    </div>
  );
}
