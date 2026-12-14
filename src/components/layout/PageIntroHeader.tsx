"use client";

import type { ReactNode } from "react";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/ui/Breadcrumbs";
import { cn } from "@/lib/utils";

interface PageIntroHeaderProps {
  breadcrumbs: readonly BreadcrumbItem[];
  title: string;
  description?: string;
  metaRight?: ReactNode;
  children?: ReactNode;
  className?: string;
  isHindi?: boolean;
}

/**
 * Shared editorial page introduction across public archive & informational routes.
 * Keeps gutters, condensed display hierarchy, brand-red underline, and spacing aligned
 * without wrapping headings inside heavy boxed containers.
 */
export function PageIntroHeader({
  breadcrumbs,
  title,
  description,
  metaRight,
  children,
  className,
  isHindi = false,
}: PageIntroHeaderProps) {
  return (
    <header className={cn("border-b border-[var(--divider)] pb-6 md:pb-8", className)}>
      <Breadcrumbs items={breadcrumbs} />

      <div className="mt-4 flex flex-col gap-4 md:mt-5 md:flex-row md:items-end md:justify-between">
        <div className="max-w-4xl min-w-0">
          <h1
            className={cn(
              "font-display text-[36px] leading-[1.05] text-[var(--heading)] sm:text-[46px] lg:text-[52px]",
              isHindi && "leading-[1.42] tracking-normal"
            )}
          >
            {title}
          </h1>
          <span aria-hidden="true" className="mt-2.5 block h-1 w-14 rounded-full bg-brand-red" />
          {description && (
            <p className="mt-3.5 max-w-2xl font-sans text-base leading-relaxed text-[var(--text-secondary)] sm:text-[17px]">
              {description}
            </p>
          )}
        </div>

        {metaRight && <div className="flex shrink-0 flex-wrap items-center gap-3">{metaRight}</div>}
      </div>

      {children && <div className="mt-5">{children}</div>}
    </header>
  );
}
