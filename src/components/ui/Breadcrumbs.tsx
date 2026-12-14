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
  separator?: "/" | ">";
  actionVariant?: "inline" | "outlined";
}

export function Breadcrumbs({
  items,
  className,
  separator = "/",
  actionVariant = "inline",
}: BreadcrumbsProps) {
  const messages = useMessages();

  return (
    <div
      className={cn(
        "mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--divider)] pb-3 text-sm",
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
                  {separator}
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
        className={cn(
          "inline-flex shrink-0 items-center gap-1.5 font-heading text-xs font-semibold transition-colors motion-reduce:transition-none",
          actionVariant === "outlined"
            ? "min-h-10 rounded-[10px] border border-brand-red/60 bg-surface px-4 py-1.5 text-brand-red hover:bg-brand-red hover:text-on-brand dark:bg-surface-glass"
            : "min-h-9 font-bold tracking-wide text-brand-red uppercase hover:opacity-80"
        )}
      >
        <span aria-hidden="true">←</span>
        <span>{messages.nav.backToHome}</span>
      </Link>
    </div>
  );
}
