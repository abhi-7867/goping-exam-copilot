import { PortalCardSkeleton, Skeleton } from '@/components/ui/Skeleton';

export default function PortalsLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading live portal monitor">
      <div className="space-y-2">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <Skeleton className="h-12 w-full rounded-xl" />
      <Skeleton className="h-16 w-full rounded-xl" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <PortalCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
