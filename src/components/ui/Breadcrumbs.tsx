"use client";

import Link from "next/link";
import { Fragment } from "react";
import { HomeIcon } from "@/components/ui/HomeIcon";
import { useMessages } from "@/i18n/context";
import { cn } from "@/lib/utils";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbsProps {
  items: readonly BreadcrumbItem[];
  className?: string;
}

export function Breadcrumbs({ items, className }: BreadcrumbsProps) {
  const messages = useMessages();

  return (
    <div
      className={cn(
        "mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3.5 text-sm",
        className
      )}
    >
      <nav aria-label={messages.nav.breadcrumbAria} className="min-w-0">
        <ol className="flex flex-wrap items-center gap-1.5 text-muted">
          <li>
            <Link
              href="/"
              className="inline-flex min-h-8 items-center gap-1.5 font-medium text-text transition-colors hover:text-brand-red"
            >
              <HomeIcon className="h-3.5 w-3.5 shrink-0" />
              <span>{messages.nav.home}</span>
            </Link>
          </li>

          {items.map((item, idx) => {
            const isLast = idx === items.length - 1;
            return (
              <Fragment key={`${item.label}-${idx}`}>
                <li aria-hidden="true" className="text-border-strong select-none">
                  /
                </li>
                <li className="min-w-0">
                  {item.href && !isLast ? (
                    <Link
                      href={item.href}
                      className="inline-flex min-h-8 items-center font-medium text-text transition-colors hover:text-brand-red"
                    >
                      {item.label}
                    </Link>
                  ) : (
                    <span
                      aria-current={isLast ? "page" : undefined}
                      className="line-clamp-1 font-medium text-muted"
                    >
                      {item.label}
                    </span>
                  )}
                </li>
              </Fragment>
            );
          })}
        </ol>
      </nav>

      <Link
        href="/"
        className="inline-flex min-h-9 shrink-0 items-center gap-1.5 font-heading text-xs font-bold tracking-wide text-brand-red uppercase transition-opacity hover:opacity-80"
      >
        <span aria-hidden="true">←</span>
        <span>{messages.nav.backToHome}</span>
      </Link>
    </div>
  );
}
