import { cn } from "../utils/cn";

interface AvatarProps {
  src?: string | null;
  alt: string;
  size?: "sm" | "md" | "lg" | "xl";
  isOnline?: boolean;
  className?: string;
}

const SIZE_MAP = { sm: "h-8 w-8", md: "h-11 w-11", lg: "h-20 w-20", xl: "h-28 w-28" };
const INDICATOR_SIZE = { sm: "h-2.5 w-2.5", md: "h-3 w-3", lg: "h-4 w-4", xl: "h-5 w-5" };

export function Avatar({ src, alt, size = "md", isOnline, className }: AvatarProps) {
  return (
    <div className={cn("relative shrink-0", SIZE_MAP[size], className)}>
      <div className="h-full w-full overflow-hidden rounded-full border border-line bg-graphite">
        {src ? (
          <img src={src} alt={alt} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-display text-ink-dim">
            {alt.charAt(0).toUpperCase()}
          </div>
        )}
      </div>
      {isOnline !== undefined && (
        <span
          className={cn(
            "absolute bottom-0 right-0 rounded-full border-2 border-void",
            INDICATOR_SIZE[size],
            // Онлайн-статус показываем не зелёной точкой (шаблонно), а искрой —
            // маленький акцентный "разряд", тематически связанный с брендом
            isOnline ? "bg-spark animate-spark-pulse" : "bg-ink-dim/40",
          )}
        />
      )}
    </div>
  );
}
