"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { Container } from "@/components/ui/Container";
import { HomeIcon } from "@/components/ui/HomeIcon";
import { getPillClassName } from "@/components/ui/Pill";
import { useLocale, useMessages } from "@/i18n/context";
import { CATEGORIES, resolveCategoryDisplayName } from "@/lib/categories.config";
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
  const { settings, navCategories, activeArticleCategory } = useSiteSettings();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<PillIndicatorState>({
    ready: false,
    x: 0,
    scaleX: 1,
    height: 36,
    top: 0,
  });

  const orderedCategories = (
    navCategories && navCategories.length > 0 ? navCategories : CATEGORIES
  ).filter((c) => c.showInNav !== false);

  const categoryLabels = Object.fromEntries(
    orderedCategories.map((category) => [
      category.slug,
      resolveCategoryDisplayName(category.slug, locale, orderedCategories, messages.categories),
    ])
  ) as Partial<Record<CategorySlug, string>>;

  const baseNavItems = getPrimaryNavItems(messages.nav.home, categoryLabels, orderedCategories);
  const existingHrefs = new Set(baseNavItems.map((i) => i.href));
  const extraCustomItems = (settings.navItems ?? [])
    .filter(
      (n) =>
        n.visible !== false && n.href.trim() && n.label.trim() && !existingHrefs.has(n.href.trim())
    )
    .sort((a, b) => a.order - b.order)
    .map((n, idx) => ({
      id: `custom-${idx}` as unknown as "home",
      href: n.href.trim(),
      label: n.label.trim(),
      isHome: false,
    }));

  const navItems = [...baseNavItems, ...extraCustomItems];
  const distributeEvenly = navItems.length <= 8;
  const [fadeEdges, setFadeEdges] = useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    function updateOverflowMask() {
      const el = scrollContainerRef.current;
      if (!el) return;
      const canLeft = el.scrollLeft > 4;
      const canRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
      setFadeEdges((prev) =>
        prev.left === canLeft && prev.right === canRight ? prev : { left: canLeft, right: canRight }
      );
    }

    function measureActive() {
      const target = scrollContainerRef.current;
      if (!target) return;
      updateOverflowMask();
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
    container.addEventListener("scroll", updateOverflowMask, { passive: true });
    window.addEventListener("resize", measureActive, { passive: true });
    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      container.removeEventListener("scroll", updateOverflowMask);
      window.removeEventListener("resize", measureActive);
    };
  }, [pathname, locale, navItems.length, activeArticleCategory]);

  const maskGradient =
    fadeEdges.left && fadeEdges.right
      ? "linear-gradient(to right, transparent, black 24px, black calc(100% - 24px), transparent)"
      : fadeEdges.left
        ? "linear-gradient(to right, transparent, black 24px, black 100%)"
        : fadeEdges.right
          ? "linear-gradient(to right, black 0, black calc(100% - 24px), transparent)"
          : undefined;

  return (
    <Container
      as="nav"
      aria-label={messages.header.primaryNavAria}
      className="relative z-[var(--z-nav)] mt-[var(--space-2)] mb-[var(--space-4)]"
    >
      <div className="w-full rounded-pill border border-border bg-surface-glass shadow-glass backdrop-blur-glass md:p-[var(--space-2)]">
        <div
          ref={scrollContainerRef}
          style={
            maskGradient ? { maskImage: maskGradient, WebkitMaskImage: maskGradient } : undefined
          }
          className={cn(
            "no-scrollbar relative flex w-full snap-x snap-proximity scroll-px-4 items-center gap-[var(--space-2)] overflow-x-auto px-[var(--space-3)] py-[var(--space-1)] md:scroll-px-2 md:px-[var(--space-2)] md:py-0",
            distributeEvenly ? "justify-start lg:justify-between lg:gap-0 lg:px-1" : "justify-start"
          )}
        >
          {/* Sliding active-pill indicator animated exclusively with GPU transform */}
          {indicator.ready && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-0 rounded-pill bg-brand-blue shadow-card transition-transform duration-[250ms] ease-out will-change-transform motion-reduce:transition-none"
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
            const isActive = isNavItemActive(pathname, item.href, activeArticleCategory);
            const isOverlayActive = isActive && !indicator.ready;

            return (
              <Fragment key={item.id}>
                {index > 0 && (
                  <span aria-hidden="true" className="h-4 w-px shrink-0 bg-border-strong/75" />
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
                      "intro-nav-pill btn-press relative z-10 inline-flex h-10 shrink-0 snap-start items-center justify-center gap-1.5 px-[var(--space-3)] py-0 leading-none whitespace-nowrap transition-[background-color,color,transform] duration-200 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:outline-none motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                    ),
                    distributeEvenly && "lg:flex-1 lg:basis-0 lg:justify-center lg:text-center",
                    locale === "hi" && "leading-[1.45] tracking-normal",
                    !isOverlayActive &&
                      "border-transparent bg-transparent shadow-none backdrop-blur-none",
                    !isActive && "hover:-translate-y-px hover:bg-surface-muted/75",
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
