import type { ReactNode } from "react";
import { cn, withDefaultDisplay } from "@/lib/utils";

export type PillVariant = "glass" | "blue" | "red" | "neutral";
export type PillSize = "sm" | "md";

const VARIANT_CLASSES: Record<PillVariant, string> = {
  glass:
    "border border-border bg-surface-glass text-text backdrop-blur-glass hover:bg-surface-glass-strong",
  blue: "bg-brand-blue text-on-brand shadow-card",
  red: "bg-brand-red text-on-brand shadow-card hover:opacity-90",
  neutral: "border border-border bg-brand-white text-brand-blue shadow-card",
};

const SIZE_CLASSES: Record<PillSize, string> = {
  sm: "px-3.5 py-1 text-xs",
  md: "px-5 py-2 text-sm",
};

export function getPillClassName(
  variant: PillVariant = "glass",
  size: PillSize = "md",
  className?: string
): string {
  return cn(
    withDefaultDisplay("inline-flex", className),
    "items-center justify-center rounded-pill font-heading font-semibold transition-colors motion-reduce:transition-none",
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size]
  );
}

interface PillProps {
  children: ReactNode;
  variant?: PillVariant;
  size?: PillSize;
  className?: string;
}

export function Pill({ children, variant = "glass", size = "md", className }: PillProps) {
  return <span className={getPillClassName(variant, size, className)}>{children}</span>;
}
