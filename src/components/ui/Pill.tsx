import type { ReactNode } from "react";
import { cn, withDefaultDisplay } from "@/lib/utils";

export type PillVariant = "glass" | "blue" | "red" | "neutral";
export type PillSize = "sm" | "md";

const VARIANT_CLASSES: Record<PillVariant, string> = {
  glass:
    "border border-border bg-surface-glass text-text backdrop-blur-glass hover:border-border-strong hover:bg-surface-glass-strong",
  blue: "bg-[linear-gradient(180deg,#2864F5_0%,#0646DE_55%,#0037BF_100%)] text-on-brand shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_4px_12px_rgba(6,70,222,0.24)] hover:brightness-105",
  red: "bg-[linear-gradient(180deg,#F0323B_0%,#E6242D_58%,#C8161E_100%)] text-on-brand shadow-[inset_0_1px_1px_rgba(255,255,255,0.24),0_4px_12px_rgba(230,36,45,0.22)] hover:brightness-105",
  neutral:
    "border border-border bg-brand-white text-brand-blue shadow-card hover:border-border-strong",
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
    "btn-press items-center justify-center rounded-pill font-heading font-semibold",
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
