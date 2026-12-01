"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { useMessages } from "@/i18n/context";
import { cn } from "@/lib/utils";

const emptySubscribe = () => () => {};

function useIsMounted(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

function SunIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

function MoonIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

interface ThemeToggleProps {
  className?: string;
}

export function ThemeToggle({ className }: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const messages = useMessages();
  const mounted = useIsMounted();

  const isDark = mounted && resolvedTheme === "dark";
  const nextTheme = isDark ? "light" : "dark";
  const ariaLabel = !mounted
    ? messages.theme.toggleGeneric
    : isDark
      ? messages.theme.switchToLight
      : messages.theme.switchToDark;

  return (
    <IconButton
      shape="pill"
      aria-label={ariaLabel}
      aria-pressed={isDark}
      onClick={() => setTheme(nextTheme)}
      className={className}
    >
      {!mounted ? (
        <span className="h-4 w-4 rounded-full bg-border-strong" aria-hidden="true" />
      ) : (
        <span className="relative flex h-4 w-4 items-center justify-center">
          <SunIcon
            className={cn(
              "absolute h-4 w-4 transition-all duration-200 motion-reduce:transition-none",
              isDark ? "scale-0 rotate-90 opacity-0" : "scale-100 rotate-0 opacity-100"
            )}
          />
          <MoonIcon
            className={cn(
              "absolute h-4 w-4 transition-all duration-200 motion-reduce:transition-none",
              isDark ? "scale-100 rotate-0 opacity-100" : "scale-0 -rotate-90 opacity-0"
            )}
          />
        </span>
      )}
    </IconButton>
  );
}
