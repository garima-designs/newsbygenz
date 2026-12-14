"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { Container } from "@/components/ui/Container";
import { HomeIcon } from "@/components/ui/HomeIcon";
import { useLocale, useMessages } from "@/i18n/context";
import { CATEGORIES, resolveCategoryDisplayName } from "@/lib/categories.config";
import { getPrimaryNavItems, isNavItemActive, triggerHomeReset } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import type { CategorySlug } from "@/types";

interface PillIndicatorState {
  ready: boolean;
  x: number;
  width: number;
}

export function CategoryNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { locale } = useLocale();
  const messages = useMessages();
  const { settings, navCategories, activeArticleCategory } = useSiteSettings();
  const trackRef = useRef<HTMLDivElement>(null);
  const [fitsViewport, setFitsViewport] = useState(true);
  const [indicator, setIndicator] = useState<PillIndicatorState>({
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
  const navKey = navItems.map((n) => `${n.id}:${n.label}`).join("|");
  const activeIndex = navItems.findIndex((item) =>
    isNavItemActive(pathname, item.href, activeArticleCategory)
  );

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    function measure() {
      const el = trackRef.current;
      if (!el) return;

      // Content-aware fit check: hide horizontal bar cleanly whenever labels exceed bar width
      const hasHorizontalOverflow = el.scrollWidth > el.clientWidth + 2;
      const items = Array.from(el.querySelectorAll<HTMLElement>("[data-nav-link='true']"));
      const hasMultiLineOrCompressed = items.some((node) => {
        const labelNode = node.querySelector<HTMLElement>("[data-nav-label='true']");
        if (!labelNode) return false;
        return labelNode.scrollWidth > labelNode.clientWidth + 2;
      });
      const canFit = !hasHorizontalOverflow && !hasMultiLineOrCompressed;
      setFitsViewport((prev) => (prev === canFit ? prev : canFit));

      const activeLink = el.querySelector<HTMLElement>('[aria-current="page"]');
      if (!activeLink || !canFit) {
        setIndicator((prev) => (prev.ready ? { ...prev, ready: false } : prev));
        return;
      }

      const cell = activeLink.parentElement;
      const x = (cell ? cell.offsetLeft : 0) + activeLink.offsetLeft;
      const width = activeLink.offsetWidth;

      setIndicator((prev) =>
        prev.ready && prev.x === x && prev.width === width ? prev : { ready: true, x, width }
      );
    }

    const initRaf = window.requestAnimationFrame(measure);

    let cancelled = false;
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) measure();
      });
    }

    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (resizeObserver) resizeObserver.observe(track);
    window.addEventListener("resize", measure, { passive: true });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(initRaf);
      resizeObserver?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [pathname, locale, navKey, activeArticleCategory]);

  return (
    <Container
      as="nav"
      aria-label={messages.header.primaryNavAria}
      aria-hidden={!fitsViewport}
      className={cn(
        "relative z-[var(--z-nav)] hidden lg:block",
        fitsViewport ? "mt-2.5 mb-3.5" : "pointer-events-none my-0 h-0 overflow-hidden opacity-0"
      )}
    >
      <div
        style={{
          backgroundImage: "var(--site-nav-glass)",
          boxShadow: "var(--site-nav-shadow)",
        }}
        className="h-14 w-full rounded-pill border border-border px-2 backdrop-blur-md"
      >
        <div
          ref={trackRef}
          className="relative grid h-full w-full auto-cols-fr grid-flow-col items-center"
        >
          {/* Shaded Electric Blue Compact Active Pill Indicator */}
          {indicator.ready && (
            <span
              aria-hidden="true"
              style={{
                width: `${indicator.width}px`,
                transform: `translate3d(${indicator.x}px, 0, 0)`,
                background: "linear-gradient(180deg, #2864F5 0%, #0646DE 55%, #0037BF 100%)",
                boxShadow:
                  "inset 0 1px 2px rgb(255 255 255 / 0.28), 0 3px 8px rgb(0 56 190 / 0.16)",
              }}
              className="pointer-events-none absolute top-2 bottom-2 left-0 z-0 rounded-pill transition-[transform,width] duration-[240ms] ease-[var(--ease-out)] will-change-[transform,width] motion-reduce:transition-none"
            />
          )}

          {navItems.map((item, index) => {
            const isActive = index === activeIndex;
            const hideSeparator =
              activeIndex !== -1 && (activeIndex === index || activeIndex === index - 1);

            return (
              <div
                key={item.id}
                className="relative flex h-full min-w-0 items-center justify-center px-1"
              >
                {index > 0 && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none absolute top-1/2 left-0 h-4 w-px -translate-x-1/2 -translate-y-1/2 bg-text transition-opacity duration-150 motion-reduce:transition-none",
                      hideSeparator ? "opacity-0" : "opacity-20"
                    )}
                  />
                )}
                <Link
                  href={item.href}
                  data-nav-link="true"
                  onMouseEnter={() => router.prefetch(item.href)}
                  onClick={(event) => {
                    if (item.isHome) {
                      triggerHomeReset(pathname, event);
                    }
                  }}
                  aria-current={isActive ? "page" : undefined}
                  style={
                    isActive && !indicator.ready
                      ? {
                          background:
                            "linear-gradient(180deg, #2864F5 0%, #0646DE 55%, #0037BF 100%)",
                          boxShadow:
                            "inset 0 1px 2px rgb(255 255 255 / 0.28), 0 3px 8px rgb(0 56 190 / 0.16)",
                        }
                      : undefined
                  }
                  className={cn(
                    "relative z-10 inline-flex h-10 max-w-full items-center justify-center rounded-pill px-3.5 text-center font-heading text-[13.5px] whitespace-nowrap transition-[color,background-color] duration-200 ease-[var(--ease-out)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none xl:px-4.5 xl:text-[14px]",
                    locale === "hi" ? "leading-[1.45] tracking-normal" : "tracking-[0.01em]",
                    isActive
                      ? "font-bold text-brand-white"
                      : "font-semibold text-[var(--text-secondary)] hover:bg-[var(--site-control-glass)] hover:text-text focus-visible:text-text"
                  )}
                >
                  <span
                    data-nav-label="true"
                    className={cn("inline-flex items-center", item.isHome && "gap-1.5")}
                  >
                    {item.isHome && <HomeIcon className="h-4 w-4 shrink-0" />}
                    <span>{item.label}</span>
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
