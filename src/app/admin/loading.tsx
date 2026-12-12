import { PageSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <PageSkeleton />
    </div>
  );
}
