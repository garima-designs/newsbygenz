import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn, withDefaultDisplay } from "@/lib/utils";

export interface IconButtonProps extends ComponentPropsWithRef<"button"> {
  "aria-label": string;
  children: ReactNode;
  variant?: "glass" | "ghost";
  shape?: "rounded" | "pill";
}

export function IconButton({
  children,
  className,
  variant = "glass",
  shape = "rounded",
  type = "button",
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        withDefaultDisplay("inline-flex", className),
        "btn-press h-10 w-10 shrink-0 items-center justify-center text-text",
        shape === "pill" ? "rounded-pill" : "rounded-[var(--radius-control)]",
        variant === "glass" &&
          "border border-border bg-surface-glass shadow-card backdrop-blur-glass hover:border-border-strong hover:bg-surface-glass-strong",
        variant === "ghost" && "hover:bg-surface-glass"
      )}
      {...props}
    >
      {children}
    </button>
  );
}
