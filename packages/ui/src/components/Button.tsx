import { ButtonHTMLAttributes, forwardRef } from "react";
import { cn } from "../utils/cn";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "ghost" | "outline" | "danger";
  size?: "sm" | "md" | "lg";
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-xl font-body font-medium",
          "transition-all duration-200 focus-visible:outline-none focus-visible:ring-2",
          "focus-visible:ring-spark focus-visible:ring-offset-2 focus-visible:ring-offset-void",
          "disabled:opacity-40 disabled:pointer-events-none",
          // Тактильный отклик — едва заметный, но делает кнопки "живыми"
          "hover:scale-[1.02] active:scale-[0.97]",
          {
            sm: "h-8 px-3 text-sm",
            md: "h-10 px-4 text-sm",
            lg: "h-12 px-6 text-base",
          }[size],
          {
            primary:
              "bg-spark-gradient text-void font-semibold hover:brightness-110 active:brightness-95",
            ghost: "text-ink hover:bg-white/5",
            outline: "border border-line text-ink hover:border-spark/40 hover:bg-spark-dim",
            danger: "bg-danger/10 text-danger border border-danger/20 hover:bg-danger/20",
          }[variant],
          className,
        )}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";
