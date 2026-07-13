import { HTMLAttributes } from "react";
import { cn } from "../utils/cn";

// Базовый прямоугольник-заглушка — из него собираются скелетоны конкретных карточек
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("animate-pulse rounded-lg bg-white/5", className)} {...props} />;
}
