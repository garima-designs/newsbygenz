import type { ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { cn } from "@/lib/utils";

export type SectionShellVariant = "default" | "tinted" | "inverted";

export interface SectionShellProps {
  id: string;
  variant?: SectionShellVariant;
  ariaLabelledBy?: string;
  headingId?: string;
  title?: string;
  subtitle?: string;
  headerLayout?: "inline" | "split";
  actionHref?: string;
  actionLabel?: string;
  rightSlot?: ReactNode;
  belowFold?: boolean;
  className?: string;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<SectionShellVariant, string> = {
  default: "bg-bg [background-image:var(--bg-glow-radial)] text-text",
  tinted: "bg-bg-elevated [background-image:var(--bg-glow-radial)] text-text",
  inverted: "section-inverted bg-bg text-text",
};

/**
 * Canonical section wrapper across all homepage bands.
 * Enforces 64px desktop / 40px phone vertical padding, uniform heading + action layout,
 * and automatic viewport containment without scroll-snap hijacking.
 */
export function SectionShell({
  id,
  variant = "default",
  ariaLabelledBy,
  headingId,
  title,
  subtitle,
  headerLayout = "inline",
  actionHref,
  actionLabel,
  rightSlot,
  belowFold = true,
  className,
  children,
}: SectionShellProps) {
  const resolvedHeadingId = ariaLabelledBy ?? headingId;

  return (
    <section
      id={id}
      aria-labelledby={resolvedHeadingId}
      className={cn(
        "scroll-mt-[var(--header-height)] overflow-x-clip py-8 md:py-12 lg:py-[var(--space-16)]",
        belowFold && "below-fold-section",
        VARIANT_CLASSES[variant],
        className
      )}
    >
      <Container>
        {title && headerLayout === "split" ? (
          <div className="flex flex-col gap-[var(--space-6)] lg:flex-row lg:items-center lg:gap-[var(--space-8)]">
            <div className="lg:w-[24%] lg:shrink-0">
              <SectionHeader
                title={title}
                subtitle={subtitle}
                headingId={resolvedHeadingId}
                actionHref={actionHref}
                actionLabel={actionLabel}
                rightSlot={rightSlot}
                layout="stacked"
              />
            </div>
            <div className="min-w-0 flex-1">{children}</div>
          </div>
        ) : (
          <>
            {title && (
              <SectionHeader
                title={title}
                subtitle={subtitle}
                headingId={resolvedHeadingId}
                actionHref={actionHref}
                actionLabel={actionLabel}
                rightSlot={rightSlot}
              />
            )}
            {children}
          </>
        )}
      </Container>
    </section>
  );
}
