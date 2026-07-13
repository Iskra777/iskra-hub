import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// Объединяет classNames и разруливает конфликты Tailwind-классов
// (например, "px-2" и "px-4" — оставит только последний)
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
