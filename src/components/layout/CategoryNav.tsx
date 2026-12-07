"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { Container } from "@/components/ui/Container";
import { HomeIcon } from "@/components/ui/HomeIcon";
import { getPillClassName } from "@/components/ui/Pill";
import { useLocale, useMessages } from "@/i18n/context";
import { CATEGORIES } from "@/lib/categories.config";
import { getPrimaryNavItems, isNavItemActive, triggerHomeReset } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import type { CategorySlug } from "@/types";

const BASE_INDICATOR_WIDTH = 100;

interface PillIndicatorState {
  ready: boolean;
  x: number;
  scaleX: number;
  height: number;
  top: number;
}

export function CategoryNav() {
  const pathname = usePathname();
  const { locale } = useLocale();
  const messages = useMessages();
  const { settings, navCategories } = useSiteSettings();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<PillIndicatorState>({
    ready: false,
    x: 0,
    scaleX: 1,
    height: 36,
    top: 0,
  });

  const categoryLabels = Object.fromEntries(
    (navCategories ?? CATEGORIES).map((category) => [
      category.slug,
      messages.categories[category.id]?.label ?? category.label,
    ])
  ) as Partial<Record<CategorySlug, string>>;

  const visibleSlugs = navCategories ? new Set(navCategories.map((c) => c.slug)) : null;

  const baseNavItems = getPrimaryNavItems(messages.nav.home, categoryLabels).filter((item) =>
    item.isHome || !visibleSlugs ? true : visibleSlugs.has(item.id as CategorySlug)
  );

  const customNavItems =
    settings.navItems && settings.navItems.length > 0
      ? [
          baseNavItems[0],
          ...settings.navItems
            .filter((n) => n.visible !== false && n.href.trim() && n.label.trim())
            .sort((a, b) => a.order - b.order)
            .map((n, idx) => ({
              id: `custom-${idx}` as unknown as "home",
              href: n.href.trim(),
              label: n.label.trim(),
              isHome: n.href.trim() === "/",
            })),
        ]
      : baseNavItems;

  const navItems = customNavItems;

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    function measureActive() {
      const target = scrollContainerRef.current;
      if (!target) return;
      const activeChip = target.querySelector<HTMLElement>('[aria-current="page"]');
      if (!activeChip) {
        setIndicator((prev) => ({ ...prev, ready: false }));
        return;
      }

      setIndicator({
        ready: true,
        x: activeChip.offsetLeft,
        scaleX: activeChip.offsetWidth / BASE_INDICATOR_WIDTH,
        height: activeChip.offsetHeight,
        top: activeChip.offsetTop,
      });
    }

    measureActive();

    let cancelled = false;
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) measureActive();
      });
    }

    const activeChip = container.querySelector<HTMLElement>('[aria-current="page"]');
    if (activeChip) {
      const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      activeChip.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "nearest",
        inline: "center",
      });
    } else {
      container.scrollLeft = 0;
    }

    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(measureActive) : null;
    if (resizeObserver) resizeObserver.observe(container);
    window.addEventListener("resize", measureActive, { passive: true });
    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      window.removeEventListener("resize", measureActive);
    };
  }, [pathname, locale]);

  return (
    <Container
      as="nav"
      aria-label={messages.header.primaryNavAria}
      className="relative z-[var(--z-nav)] mt-2 mb-4"
    >
      <div className="rounded-pill border border-border bg-surface-glass shadow-glass backdrop-blur-glass md:p-1.5">
        <div
          ref={scrollContainerRef}
          className="no-scrollbar relative flex snap-x snap-proximity scroll-px-4 items-center gap-1 overflow-x-auto [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)] py-1.5 pr-4 pl-4 md:scroll-px-1 md:px-1 md:py-0 xl:justify-between xl:gap-1 xl:[mask-image:none] xl:px-2"
        >
          {/* Sliding active-pill indicator animated exclusively with GPU transform */}
          {indicator.ready && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-0 rounded-pill bg-brand-blue shadow-card transition-transform duration-300 ease-[var(--ease-spring)] motion-reduce:transition-none"
              style={{
                top: `${indicator.top}px`,
                width: `${BASE_INDICATOR_WIDTH}px`,
                height: `${indicator.height}px`,
                transformOrigin: "left center",
                transform: `translate3d(${indicator.x}px, 0, 0) scaleX(${indicator.scaleX})`,
              }}
            />
          )}

          {navItems.map((item, index) => {
            const isActive = isNavItemActive(pathname, item.href);
            const isOverlayActive = isActive && !indicator.ready;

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
                  style={{ "--nav-index": index } as CSSProperties}
                  className={cn(
                    getPillClassName(
                      isOverlayActive ? "blue" : "glass",
                      "md",
                      "intro-nav-pill btn-press relative z-10 h-10 shrink-0 snap-start gap-1.5 whitespace-nowrap md:h-9 xl:px-3 2xl:px-4"
                    ),
                    !isOverlayActive &&
                      "border-transparent bg-transparent shadow-none backdrop-blur-none",
                    isActive && "!text-on-brand"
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
