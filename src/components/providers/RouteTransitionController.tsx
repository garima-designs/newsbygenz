"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void | Promise<void>) => {
    finished: Promise<void>;
  };
};

/**
 * Intercepts internal same-origin navigation clicks and runs Next App Router navigation
 * inside `document.startViewTransition` for soft route cross-fades when supported and
 * when `prefers-reduced-motion` is not active. Also enables JS progressive reveal gating.
 */
export function RouteTransitionController() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    document.documentElement.dataset.motion = "js";
  }, []);

  useEffect(() => {
    function handleDocumentClick(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) return;

      const anchor = target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor) return;
      if (
        anchor.hasAttribute("download") ||
        anchor.hasAttribute("data-no-transition") ||
        (anchor.target && anchor.target !== "_self")
      ) {
        return;
      }

      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:")) return;

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (url.origin !== window.location.origin) return;
      if (url.pathname === pathname && url.search === window.location.search) return;

      const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const doc = document as ViewTransitionDocument;
      if (prefersReducedMotion || typeof doc.startViewTransition !== "function") {
        return;
      }

      event.preventDefault();
      doc.startViewTransition(() => {
        router.push(`${url.pathname}${url.search}${url.hash}`);
      });
    }

    document.addEventListener("click", handleDocumentClick);
    return () => document.removeEventListener("click", handleDocumentClick);
  }, [pathname, router]);

  return null;
}
