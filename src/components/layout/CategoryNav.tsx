"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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
  top: number;
  width: number;
}

export function CategoryNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { locale } = useLocale();
  const messages = useMessages();
  const { settings, navCategories, activeArticleCategory } = useSiteSettings();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<NavIndicatorState>({
    ready: false,
    x: 0,
    top: 40,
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
      const activeLink = target.querySelector<HTMLElement>('[aria-current="page"]');
      if (!activeLink) {
        setIndicator((prev) => (prev.ready ? { ...prev, ready: false } : prev));
        return;
      }

      const labelEl = activeLink.querySelector<HTMLElement>('[data-nav-label="true"]');
      const cell = activeLink.parentElement;
      const x =
        (cell ? cell.offsetLeft : 0) + activeLink.offsetLeft + (labelEl ? labelEl.offsetLeft : 0);
      const top =
        (cell ? cell.offsetTop : 0) +
        activeLink.offsetTop +
        (labelEl ? labelEl.offsetTop + labelEl.offsetHeight + 5 : activeLink.offsetHeight - 8);
      const width = labelEl ? labelEl.offsetWidth : activeLink.offsetWidth;

      setIndicator((prev) =>
        prev.ready && prev.x === x && prev.top === top && prev.width === width
          ? prev
          : { ready: true, x, top, width }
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
      <div className="h-16 w-full rounded-pill border border-border bg-surface-glass px-3 shadow-glass backdrop-blur-glass lg:rounded-[var(--radius-card)] lg:px-2">
        <div
          ref={scrollContainerRef}
          style={
            maskGradient ? { maskImage: maskGradient, WebkitMaskImage: maskGradient } : undefined
          }
          className={cn(
            "no-scrollbar relative flex h-full w-full snap-x snap-proximity scroll-px-4 items-center gap-0 overflow-x-auto",
            distributeEvenly &&
              "lg:grid lg:auto-cols-fr lg:grid-flow-col lg:items-center lg:overflow-visible"
          )}
        >
          {/* Single shared 2px gradient underline sliding smoothly across active text cell */}
          {indicator.ready && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-0 z-0 h-[2px] rounded-full transition-[transform,width] duration-[260ms] ease-[var(--ease-out)] will-change-[transform,width] [background:var(--gradient-accent)] motion-reduce:transition-none"
              style={{
                top: `${indicator.top}px`,
                width: `${indicator.width}px`,
                transform: `translate3d(${indicator.x}px, 0, 0)`,
              }}
            />
          )}

          {navItems.map((item, index) => {
            const isActive = index === activeIndex;
            const isOverlayActive = isActive && !indicator.ready;
            const hideSeparator =
              activeIndex !== -1 && (activeIndex === index || activeIndex === index - 1);

            return (
              <div
                key={item.id}
                className={cn(
                  "relative flex h-full min-w-0 shrink-0 snap-start items-center px-3 lg:px-1.5",
                  distributeEvenly && "lg:shrink"
                )}
              >
                {index > 0 && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none absolute top-1/2 left-0 h-4 w-px -translate-x-1/2 -translate-y-1/2 bg-text transition-opacity duration-150 motion-reduce:transition-none",
                      hideSeparator ? "opacity-0" : "opacity-25"
                    )}
                  />
                )}
                <Link
                  href={item.href}
                  onMouseEnter={() => router.prefetch(item.href)}
                  onClick={(event) => {
                    if (item.isHome) {
                      triggerHomeReset(pathname, event);
                    }
                  }}
                  aria-current={isActive ? "page" : undefined}
                  style={{ "--nav-index": index } as CSSProperties}
                  className={cn(
                    "intro-nav-pill group relative z-10 inline-flex h-11 w-full items-center justify-center rounded-[8px] px-1 text-center font-heading text-[13px] tracking-[0.01em] whitespace-nowrap transition-opacity duration-200 ease-[var(--ease-out)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none xl:text-[14px]",
                    locale === "hi" && "leading-[1.45] tracking-normal",
                    isActive
                      ? "font-bold text-text opacity-100"
                      : "font-semibold text-text opacity-75 hover:opacity-100 focus-visible:opacity-100"
                  )}
                >
                  <span
                    data-nav-label="true"
                    className={cn(
                      "relative inline-flex items-center transition-transform duration-200 ease-[var(--ease-out)] group-hover:-translate-y-px motion-reduce:transition-none motion-reduce:group-hover:translate-y-0",
                      item.isHome && "gap-2"
                    )}
                  >
                    {item.isHome && <HomeIcon className="h-[18px] w-[18px] shrink-0" />}
                    <span>{item.label}</span>
                    {!isActive && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute right-0 -bottom-[7px] left-0 h-[2px] origin-center scale-x-0 rounded-full transition-transform duration-200 ease-[var(--ease-out)] [background:var(--gradient-accent)] group-hover:scale-x-100 group-focus-visible:scale-x-100 motion-reduce:transition-none"
                      />
                    )}
                    {isOverlayActive && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute right-0 -bottom-[7px] left-0 h-[2px] rounded-full [background:var(--gradient-accent)]"
                      />
                    )}
                  </span>
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </Container>
  );
}
