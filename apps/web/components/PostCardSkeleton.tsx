import { GlassCard, Skeleton } from "@iskra-hub/ui";

// Повторяет разметку PostCard, чтобы контент не "прыгал" при подмене скелетона на реальные данные
export function PostCardSkeleton() {
  return (
    <GlassCard className="p-5">
      <div className="flex items-start gap-3">
        <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-20" />
          </div>

          <Skeleton className="mt-3 h-4 w-full" />
          <Skeleton className="mt-2 h-4 w-4/5" />

          <div className="mt-4 flex items-center gap-5">
            <Skeleton className="h-4 w-10" />
            <Skeleton className="h-4 w-10" />
          </div>
        </div>
      </div>
    </GlassCard>
  );
}
