"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Reveal } from "@/components/ui/Reveal";
import { useMessages } from "@/i18n/context";
import { cn } from "@/lib/utils";

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  headingId?: string;
  actionHref?: string;
  actionLabel?: string;
  layout?: "inline" | "stacked";
  dividerTone?: "default" | "red";
  rightSlot?: ReactNode;
  className?: string;
}

export function SectionHeader({
  title,
  subtitle,
  headingId,
  actionHref,
  actionLabel,
  layout = "inline",
  dividerTone = "default",
  rightSlot,
  className,
}: SectionHeaderProps) {
  const messages = useMessages();
  const resolvedActionLabel = actionLabel || messages.actions.viewAll;
  const isStacked = layout === "stacked";

  return (
    <Reveal
      className={cn(
        "flex flex-col gap-4",
        isStacked ? "items-start" : "md:flex-row md:items-center md:justify-between",
        className
      )}
    >
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col gap-3",
          !isStacked && "md:flex-row md:items-center md:gap-5"
        )}
      >
        <div className="min-w-0 shrink-0 overflow-visible">
          <h2
            id={headingId}
            className="text-section-title overflow-visible py-[0.08em] text-[var(--heading)]"
          >
            {title}
          </h2>
          <span
            aria-hidden="true"
            data-underline-draw="true"
            className="mt-1.5 block h-1 w-14 bg-brand-red"
          />
        </div>

        {subtitle && (
          <>
            {!isStacked && (
              <span
                aria-hidden="true"
                className={cn(
                  "hidden h-7 shrink-0 md:block",
                  dividerTone === "red" ? "w-[2px] bg-brand-red" : "w-px bg-border-strong"
                )}
              />
            )}
            <p
              title={subtitle}
              className={cn(
                "text-body max-w-2xl min-w-0 py-[0.06em] text-[var(--text-secondary)]",
                isStacked ? "line-clamp-3" : "line-clamp-2"
              )}
            >
              {subtitle}
            </p>
          </>
        )}
      </div>

      {(actionHref || rightSlot) && (
        <div className="flex w-full flex-wrap items-center gap-3 md:w-auto md:shrink-0">
          {actionHref && (
            <Link
              href={actionHref}
              className="link-underline inline-flex min-h-11 shrink-0 items-center gap-2 font-heading text-sm font-bold whitespace-nowrap text-brand-red transition-opacity hover:opacity-85 md:min-h-8"
            >
              <span>{resolvedActionLabel}</span>
              <span aria-hidden="true">→</span>
            </Link>
          )}
          {rightSlot}
        </div>
      )}
    </Reveal>
  );
}
