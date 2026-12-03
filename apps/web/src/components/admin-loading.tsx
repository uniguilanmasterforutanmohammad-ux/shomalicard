import { Skeleton, SkeletonRow } from '@/components/ui/skeleton';

/** حالت بارگذاری پنل مدیریت با اسکلت. */
export function AdminLoading({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-5" aria-busy="true" aria-live="polite">
      <span className="sr-only">در حال بارگذاری…</span>
      <div className="space-y-2">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="rounded-surface border-line border-border bg-card">
        <div className="space-y-2 border-b border-border p-5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-56" />
        </div>
        <div className="space-y-4 p-5">
          {Array.from({ length: rows }).map((_, index) => (
            <SkeletonRow key={index} shimmer />
          ))}
        </div>
      </div>
    </div>
  );
}
