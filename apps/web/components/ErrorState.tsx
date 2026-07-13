import { AlertTriangle } from "lucide-react";
import { GlassCard, Button } from "@iskra-hub/ui";

interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({ message = "Щось пішло не так. Спробуйте ще раз.", onRetry }: ErrorStateProps) {
  return (
    <GlassCard className="flex flex-col items-center gap-3 p-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger">
        <AlertTriangle size={22} />
      </div>
      <p className="text-sm text-ink-dim">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Спробувати ще раз
        </Button>
      )}
    </GlassCard>
  );
}
