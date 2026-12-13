import type { ReactNode } from "react";
import { SectionShell } from "@/components/layout/SectionShell";

interface ScreenSectionProps {
  id: string;
  ariaLabelledBy?: string;
  tone?: "base" | "elevated";
  inverted?: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * Legacy adapter delegating to canonical `SectionShell`.
 */
export function ScreenSection({
  id,
  ariaLabelledBy,
  tone = "base",
  inverted = false,
  children,
  className,
}: ScreenSectionProps) {
  const variant = inverted ? "inverted" : tone === "elevated" ? "tinted" : "default";
  return (
    <SectionShell id={id} variant={variant} ariaLabelledBy={ariaLabelledBy} className={className}>
      {children}
    </SectionShell>
  );
}
