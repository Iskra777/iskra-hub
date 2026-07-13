import { HTMLAttributes, forwardRef } from "react";
import { cn } from "../utils/cn";

interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  glow?: boolean; // добавляет едва заметное свечение по краю (для акцентных карточек)
  hoverable?: boolean; // лёгкий "подъём" + акцентная рамка при наведении — для кликабельных карточек
}

// Базовая стеклянная поверхность — используется для постов, карточек профиля,
// модалок, боковых панелей. Единая точка настройки "стеклянности" всего продукта.
export const GlassCard = forwardRef<HTMLDivElement, GlassCardProps>(
  ({ className, glow, hoverable, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          "rounded-2xl border border-line bg-surface backdrop-blur-xl",
          "shadow-[0_8px_32px_rgba(0,0,0,0.4)]",
          glow && "shadow-[0_0_24px_rgba(255,165,0,0.08)]",
          hoverable &&
            "transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-spark/30 hover:shadow-[0_12px_36px_rgba(0,0,0,0.5),0_0_20px_rgba(255,165,0,0.06)]",
          className,
        )}
        {...props}
      />
    );
  },
);
GlassCard.displayName = "GlassCard";
