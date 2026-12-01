import type { ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { cn } from "@/lib/utils";

interface ScreenSectionProps {
  id: string;
  ariaLabelledBy?: string;
  tone?: "base" | "elevated";
  /**
   * When true, applies `.section-inverted` so this section renders in the
   * opposite theme polarity of the surrounding page (full-bleed edge-to-edge).
   */
  inverted?: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * Full-screen editorial section wrapper for desktop (>=1024px) with
 * alternating background separation and sticky-header-aware scroll margin.
 */
export function ScreenSection({
  id,
  ariaLabelledBy,
  tone = "base",
  inverted = false,
  children,
  className,
}: ScreenSectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={ariaLabelledBy}
      className={cn(
        "scroll-mt-[var(--header-height)] overflow-x-clip py-11 md:py-12 lg:flex lg:min-h-[calc(100svh-var(--header-height))] lg:snap-start lg:flex-col lg:justify-center lg:py-20",
        inverted && "section-inverted",
        tone === "elevated" ? "bg-bg-elevated text-text" : "bg-bg text-text",
        className
      )}
    >
      <Container>{children}</Container>
    </section>
  );
}
