"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useRef } from "react";
import { Container } from "@/components/ui/Container";
import { HomeIcon } from "@/components/ui/HomeIcon";
import { getPillClassName } from "@/components/ui/Pill";
import { useMessages } from "@/i18n/context";
import { CATEGORIES } from "@/lib/categories.config";
import { getPrimaryNavItems, isNavItemActive, triggerHomeReset } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import type { CategorySlug } from "@/types";

export function CategoryNav() {
  const pathname = usePathname();
  const messages = useMessages();
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const categoryLabels = Object.fromEntries(
    CATEGORIES.map((category) => [
      category.slug,
      messages.categories[category.id]?.label ?? category.label,
    ])
  ) as Partial<Record<CategorySlug, string>>;

  const navItems = getPrimaryNavItems(messages.nav.home, categoryLabels);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const activeChip = container.querySelector<HTMLElement>('[aria-current="page"]');
    if (!activeChip) {
      container.scrollLeft = 0;
      return;
    }

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    activeChip.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "nearest",
      inline: "center",
    });
  }, [pathname]);

  return (
    <Container
      as="nav"
      aria-label={messages.header.primaryNavAria}
      className="relative z-[var(--z-nav)] mt-2 mb-4"
    >
      <div className="rounded-pill border border-border bg-surface-glass shadow-glass backdrop-blur-glass md:p-1.5">
        <div
          ref={scrollContainerRef}
          className="no-scrollbar flex snap-x snap-proximity scroll-px-4 items-center gap-1 overflow-x-auto [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)] py-1.5 pr-4 pl-4 md:scroll-px-1 md:px-1 md:py-0 xl:justify-between xl:gap-1 xl:[mask-image:none] xl:px-2"
        >
          {navItems.map((item, index) => {
            const isActive = isNavItemActive(pathname, item.href);

            return (
              <Fragment key={item.id}>
                {index > 0 && (
                  <span aria-hidden="true" className="h-4 w-px shrink-0 bg-border-strong" />
                )}
                <Link
                  href={item.href}
                  onClick={(event) => {
                    if (item.isHome) {
                      triggerHomeReset(pathname, event);
                    }
                  }}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    getPillClassName(
                      isActive ? "blue" : "glass",
                      "md",
                      "h-10 shrink-0 snap-start gap-1.5 whitespace-nowrap md:h-9 xl:px-3 2xl:px-4"
                    ),
                    !isActive && "border-transparent bg-transparent shadow-none backdrop-blur-none"
                  )}
                >
                  {item.isHome && <HomeIcon className="h-4 w-4 shrink-0" />}
                  <span>{item.label}</span>
                </Link>
              </Fragment>
            );
          })}
        </div>
      </div>
    </Container>
  );
}
