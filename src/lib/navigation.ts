import { CATEGORIES, type CategoryConfig } from "@/lib/categories.config";
import type { CategorySlug } from "@/types";

export interface PrimaryNavItem {
  id: "home" | CategorySlug;
  href: string;
  label: string;
  isHome: boolean;
}

/**
 * Returns the primary navigation items with "Home" always placed first,
 * followed by enabled editorial categories in admin order.
 */
export function getPrimaryNavItems(
  homeLabel: string,
  categoryLabels?: Partial<Record<CategorySlug, string>>,
  categoriesList: readonly Pick<CategoryConfig, "slug" | "label" | "showInNav">[] = CATEGORIES
): PrimaryNavItem[] {
  const homeItem: PrimaryNavItem = {
    id: "home",
    href: "/",
    label: homeLabel,
    isHome: true,
  };

  const categoryItems: PrimaryNavItem[] = categoriesList
    .filter((category) => category.showInNav !== false)
    .map((category) => ({
      id: category.slug,
      href: `/${category.slug}`,
      label: categoryLabels?.[category.slug] ?? category.label,
      isHome: false,
    }));

  return [homeItem, ...categoryItems];
}

/**
 * Determines whether a navigation href is active for the current pathname.
 * Home ("/") matches only exact "/", whereas categories match `/{slug}`, `/category/{slug}`,
 * nested routes, and active article pages belonging to that category.
 */
export function isNavItemActive(
  pathname: string,
  href: string,
  activeCategorySlug?: string | null
): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  const cleanSlug = href.replace(/^\//, "");
  if (
    pathname === href ||
    pathname.startsWith(`${href}/`) ||
    pathname === `/category/${cleanSlug}` ||
    pathname.startsWith(`/category/${cleanSlug}/`)
  ) {
    return true;
  }
  if (pathname.startsWith("/article/") && activeCategorySlug) {
    return activeCategorySlug.toLowerCase() === cleanSlug.toLowerCase();
  }
  return false;
}

/**
 * When clicking a Home link while already on "/", prevents redundant navigation,
 * smooth-scrolls to the top, and resets the hero slider back to slide 1.
 */
export function triggerHomeReset(
  pathname: string,
  event?: { preventDefault?: () => void }
): boolean {
  if (pathname !== "/" || typeof window === "undefined") {
    return false;
  }

  event?.preventDefault?.();
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
  window.dispatchEvent(new CustomEvent("kbg:reset-hero"));
  return true;
}
