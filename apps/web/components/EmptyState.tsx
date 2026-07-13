import { ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { GlassCard, Button } from "@iskra-hub/ui";

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon, title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <GlassCard glow className="flex flex-col items-center gap-3 px-8 py-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-spark-dim text-spark">
        {icon ?? <Sparkles size={24} />}
      </div>
      <h3 className="font-display text-lg font-bold">{title}</h3>
      {description && <p className="max-w-xs text-sm text-ink-dim">{description}</p>}
      {actionLabel && onAction && (
        <Button size="sm" onClick={onAction} className="mt-1">
          {actionLabel}
        </Button>
      )}
    </GlassCard>
  );
}
