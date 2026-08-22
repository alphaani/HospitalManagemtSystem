import { LoadingSkeleton } from "@/components/shared/loading-skeleton";

export default function Loading() {
  return (
    <div className="p-6 space-y-6 max-w-[1400px]">
      <div className="space-y-2">
        <div className="h-8 w-48 bg-slate-200 animate-pulse rounded-md" />
        <div className="h-4 w-72 bg-slate-100 animate-pulse rounded-md" />
      </div>
      <LoadingSkeleton type="stat" cols={4} />
      <LoadingSkeleton type="table" rows={6} />
    </div>
  );
}
