"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { useTheme } from "@/components/providers/ThemeProvider";
import { HomeIcon } from "@/components/ui/HomeIcon";
import { useMessages } from "@/i18n/context";
import { isNavItemActive, triggerHomeReset } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const emptySubscribe = () => () => {};

interface MobileBottomNavProps {
  drawerOpen: boolean;
  searchOpen: boolean;
  onOpenDrawer: (triggerEl?: HTMLButtonElement | null) => void;
  onOpenSearch: (triggerEl: HTMLButtonElement) => void;
}

export function MobileBottomNav({
  drawerOpen,
  searchOpen,
  onOpenDrawer,
  onOpenSearch,
}: MobileBottomNavProps) {
  const pathname = usePathname();
  const messages = useMessages();
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (drawerOpen || searchOpen) {
    return null;
  }

  const isHomeActive = isNavItemActive(pathname, "/");
  const isSearchActive = pathname === "/search";
  const isDark = mounted && resolvedTheme === "dark";
  const nextTheme = isDark ? "light" : "dark";

  return (
    <nav
      aria-label={messages.nav.bottomNavAria}
      className="vt-mobile-bar fixed inset-x-0 bottom-0 z-[var(--z-header)] h-[calc(56px+env(safe-area-inset-bottom))] border-t border-border bg-bg-elevated/[0.96] pb-[env(safe-area-inset-bottom)] shadow-glass backdrop-blur-glass md:hidden"
    >
      <div className="grid h-14 grid-cols-4 items-center px-2">
        <Link
          href="/"
          onClick={(event) => triggerHomeReset(pathname, event)}
          aria-current={isHomeActive ? "page" : undefined}
          className={cn(
            "flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 rounded-[12px] px-2 text-[11px] font-semibold transition-colors motion-reduce:transition-none",
            isHomeActive ? "text-brand-blue" : "text-muted hover:text-text"
          )}
        >
          <HomeIcon className="h-5 w-5" />
          <span>{messages.nav.home}</span>
        </Link>

        <button
          type="button"
          onClick={(event) => onOpenDrawer(event.currentTarget)}
          className="flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 rounded-[12px] px-2 text-[11px] font-semibold text-muted transition-colors hover:text-text motion-reduce:transition-none"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="h-5 w-5"
          >
            <rect width="7" height="7" x="3" y="3" rx="1" />
            <rect width="7" height="7" x="14" y="3" rx="1" />
            <rect width="7" height="7" x="14" y="14" rx="1" />
            <rect width="7" height="7" x="3" y="14" rx="1" />
          </svg>
          <span>{messages.nav.sections}</span>
        </button>

        <button
          type="button"
          onClick={(event) => onOpenSearch(event.currentTarget)}
          aria-current={isSearchActive ? "page" : undefined}
          className={cn(
            "flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 rounded-[12px] px-2 text-[11px] font-semibold transition-colors motion-reduce:transition-none",
            isSearchActive ? "text-brand-blue" : "text-muted hover:text-text"
          )}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="h-5 w-5"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <span>{messages.nav.search}</span>
        </button>

        <button
          type="button"
          onClick={() => setTheme(nextTheme)}
          aria-label={
            !mounted
              ? messages.theme.toggleGeneric
              : isDark
                ? messages.theme.switchToLight
                : messages.theme.switchToDark
          }
          className="flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 rounded-[12px] px-2 text-[11px] font-semibold text-muted transition-colors hover:text-text motion-reduce:transition-none"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="h-5 w-5"
          >
            {isDark ? (
              <>
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
              </>
            ) : (
              <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
            )}
          </svg>
          <span>{messages.nav.theme}</span>
        </button>
      </div>
    </nav>
  );
}
