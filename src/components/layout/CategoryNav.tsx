"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { Container } from "@/components/ui/Container";
import { HomeIcon } from "@/components/ui/HomeIcon";
import { useLocale, useMessages } from "@/i18n/context";
import { CATEGORIES, resolveCategoryDisplayName } from "@/lib/categories.config";
import { getPrimaryNavItems, isNavItemActive, triggerHomeReset } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import type { CategorySlug } from "@/types";

interface NavIndicatorState {
  ready: boolean;
  x: number;
  width: number;
}

export function CategoryNav() {
  const pathname = usePathname();
  const { locale } = useLocale();
  const messages = useMessages();
  const { settings, navCategories, activeArticleCategory } = useSiteSettings();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [indicator, setIndicator] = useState<NavIndicatorState>({
    ready: false,
    x: 0,
    width: 0,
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
  const navKey = navItems.map((n) => `${n.id}:${n.label}`).join("|");
  const activeIndex = navItems.findIndex((item) =>
    isNavItemActive(pathname, item.href, activeArticleCategory)
  );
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
        setIndicator((prev) => (prev.ready ? { ...prev, ready: false } : prev));
        return;
      }

      const cell = activeChip.parentElement;
      const x = cell ? cell.offsetLeft + activeChip.offsetLeft : activeChip.offsetLeft;
      const width = activeChip.offsetWidth;
      setIndicator((prev) =>
        prev.ready && prev.x === x && prev.width === width ? prev : { ready: true, x, width }
      );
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
  }, [pathname, locale, navKey, activeArticleCategory]);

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
      <div className="h-16 w-full rounded-[18px] border border-border bg-surface-glass p-[6px] shadow-glass backdrop-blur-glass">
        <div
          ref={scrollContainerRef}
          onMouseLeave={() => setHoveredIndex(null)}
          style={
            maskGradient ? { maskImage: maskGradient, WebkitMaskImage: maskGradient } : undefined
          }
          className={cn(
            "no-scrollbar relative flex h-full w-full snap-x snap-proximity scroll-px-4 items-center gap-0 overflow-x-auto",
            distributeEvenly &&
              "lg:grid lg:auto-cols-fr lg:grid-flow-col lg:items-center lg:overflow-visible"
          )}
        >
          {/* Animated active box (12px radius, inset 6px vertically via bar padding & 8px horizontally per cell) */}
          {indicator.ready && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 z-0 h-full rounded-[12px] border border-[var(--nav-active-border)] bg-[var(--nav-active-bg)] transition-[transform,width] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[transform,width] motion-reduce:transition-none"
              style={{
                width: `${indicator.width}px`,
                transform: `translate3d(${indicator.x}px, 0, 0)`,
              }}
            >
              <span className="absolute bottom-0 left-1/2 h-[3px] w-6 -translate-x-1/2 rounded-full bg-brand-red" />
            </span>
          )}

          {navItems.map((item, index) => {
            const isActive = index === activeIndex;
            const isOverlayActive = isActive && !indicator.ready;
            const hideSeparator =
              (activeIndex !== -1 && (activeIndex === index || activeIndex === index - 1)) ||
              (hoveredIndex !== null && (hoveredIndex === index || hoveredIndex === index - 1));

            return (
              <div
                key={item.id}
                className={cn(
                  "relative flex h-full min-w-0 shrink-0 snap-start items-center px-2",
                  distributeEvenly && "lg:shrink"
                )}
              >
                {index > 0 && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none absolute top-1/2 left-0 h-[18px] w-px -translate-x-1/2 -translate-y-1/2 bg-muted/40 transition-opacity duration-150 motion-reduce:transition-none",
                      hideSeparator && "opacity-0"
                    )}
                  />
                )}
                <Link
                  href={item.href}
                  onMouseEnter={() => setHoveredIndex(index)}
                  onFocus={() => setHoveredIndex(index)}
                  onBlur={() => setHoveredIndex((prev) => (prev === index ? null : prev))}
                  onClick={(event) => {
                    if (item.isHome) {
                      triggerHomeReset(pathname, event);
                    }
                  }}
                  aria-current={isActive ? "page" : undefined}
                  style={{ "--nav-index": index } as CSSProperties}
                  className={cn(
                    "intro-nav-pill btn-press relative z-10 inline-flex h-full w-full items-center justify-center rounded-[12px] px-3 text-center font-heading text-[13px] font-bold tracking-[0.01em] whitespace-nowrap transition-[background-color,color,transform] duration-200 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:outline-none motion-reduce:transition-none motion-reduce:hover:translate-y-0 lg:px-2 xl:text-[14px]",
                    item.isHome && "gap-2",
                    locale === "hi" && "leading-[1.45] font-semibold tracking-normal",
                    isActive
                      ? "text-[var(--nav-active-text)]"
                      : "text-text hover:-translate-y-px hover:bg-[var(--nav-hover-bg)]",
                    isOverlayActive &&
                      "border border-[var(--nav-active-border)] bg-[var(--nav-active-bg)]"
                  )}
                >
                  {item.isHome && <HomeIcon className="h-[18px] w-[18px] shrink-0" />}
                  <span>{item.label}</span>
                  {isOverlayActive && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-1/2 h-[3px] w-6 -translate-x-1/2 rounded-full bg-brand-red"
                    />
                  )}
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </Container>
  );
}
