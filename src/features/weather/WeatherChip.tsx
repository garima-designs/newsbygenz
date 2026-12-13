"use client";

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useMessages } from "@/i18n/context";
import { formatMessage } from "@/i18n/messages";
import { cn } from "@/lib/utils";
import { useWeather } from "./useWeather";
import { WeatherIcon } from "./WeatherIcon";
import {
  computeWeatherPopoverPosition,
  POPOVER_WIDTH,
  type PopoverLayout,
} from "./weatherPopover.utils";

interface WeatherChipProps {
  className?: string;
  hideCityOnMd?: boolean;
}

const HOVER_OPEN_DELAY_MS = 150;
const HOVER_CLOSE_DELAY_MS = 160;
const emptySubscribe = () => () => {};

function useIsHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

export function WeatherChip({ className, hideCityOnMd = false }: WeatherChipProps) {
  const weather = useWeather();
  const hasHydrated = useIsHydrated();

  const status = hasHydrated ? weather.status : "loading";
  const data = hasHydrated ? weather.data : null;
  const fallbackCity = hasHydrated ? weather.fallbackCity : null;
  const errorCode = hasHydrated ? weather.errorCode : null;
  const messages = useMessages();
  const popoverId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const [popoverOpen, setPopoverOpen] = useState(false);
  const [layout, setLayout] = useState<PopoverLayout>({
    isMobileModal: false,
    top: 0,
    left: 0,
  });

  const clearHoverTimers = useCallback(() => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const updatePopoverPosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;
    const rect = triggerEl.getBoundingClientRect();
    setLayout(
      computeWeatherPopoverPosition(rect, {
        width: window.innerWidth,
        height: window.innerHeight,
      })
    );
  }, []);

  const openPopoverNow = useCallback(() => {
    clearHoverTimers();
    updatePopoverPosition();
    setPopoverOpen(true);
  }, [clearHoverTimers, updatePopoverPosition]);

  const scheduleHoverOpen = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (popoverOpen || openTimerRef.current !== null) return;
    openTimerRef.current = window.setTimeout(() => {
      openTimerRef.current = null;
      updatePopoverPosition();
      setPopoverOpen(true);
    }, HOVER_OPEN_DELAY_MS);
  }, [popoverOpen, updatePopoverPosition]);

  const scheduleHoverClose = useCallback(() => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setPopoverOpen(false);
    }, HOVER_CLOSE_DELAY_MS);
  }, []);

  useEffect(() => clearHoverTimers, [clearHoverTimers]);

  useEffect(() => {
    if (!popoverOpen) return;

    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setPopoverOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPopoverOpen(false);
        triggerRef.current?.focus();
      }
    }

    function handleScroll() {
      setPopoverOpen(false);
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, { passive: true, capture: true });
    window.addEventListener("resize", updatePopoverPosition, { passive: true });

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll, { capture: true });
      window.removeEventListener("resize", updatePopoverPosition);
    };
  }, [popoverOpen, updatePopoverPosition]);

  const isLoading = status === "idle" || status === "locating" || status === "loading";

  if (isLoading && !data) {
    const label = status === "locating" ? messages.weather.locating : messages.weather.loading;
    return (
      <div
        role="status"
        aria-label={label}
        title={label}
        className={cn(
          "inline-flex max-w-[190px] min-w-0 items-center gap-1.5 text-sm font-medium whitespace-nowrap text-muted md:min-w-[132px]",
          className
        )}
      >
        <span
          aria-hidden="true"
          className="h-5 w-5 shrink-0 animate-pulse rounded-full bg-border-strong motion-reduce:animate-none"
        />
        <span
          aria-hidden="true"
          className="h-3.5 w-24 animate-pulse rounded-pill bg-border motion-reduce:animate-none"
        />
        <span className="sr-only">{label}</span>
      </div>
    );
  }

  if (status === "error" || !data) {
    if (!fallbackCity) {
      return (
        <div
          className={cn("max-w-[190px] min-w-0 md:min-w-[132px]", className)}
          aria-hidden="true"
        />
      );
    }

    const isDev = process.env.NODE_ENV === "development";
    const errorTooltip =
      isDev && errorCode
        ? `${messages.weather.unavailable} (${errorCode}) — ${fallbackCity}`
        : `${messages.weather.unavailable} — ${fallbackCity}`;

    return (
      <div
        title={errorTooltip}
        aria-label={`${messages.weather.locationPrefix}: ${fallbackCity}`}
        className={cn(
          "inline-flex max-w-[190px] min-w-0 items-center gap-1.5 text-sm font-medium whitespace-nowrap text-muted md:min-w-[132px]",
          className
        )}
      >
        <WeatherIcon iconCode="03d" isDay conditionKey="cloudy" className="shrink-0 opacity-75" />
        <span className={cn("min-w-0 truncate text-text", hideCityOnMd && "hidden lg:inline")}>
          {fallbackCity}
        </span>
      </div>
    );
  }

  const roundedTemp = Math.round(data.tempC);
  const roundedFeelsLike = Math.round(data.feelsLikeC);
  const localizedCondition =
    (data.conditionKey && messages.weather.conditions[data.conditionKey]) || data.condition;
  const displayCity = data.city === "Your area" ? messages.weather.yourArea : data.city;
  const providerName = data.provider === "open-meteo" ? "Open-Meteo" : "OpenWeather";
  const summaryTooltip = `${localizedCondition}, ${messages.weather.feelsLike} ${roundedFeelsLike}°C`;
  const detailText = `${roundedTemp}°C · ${displayCity} (${summaryTooltip})`;

  const popoverCard = (
    <div
      ref={popoverRef}
      id={popoverId}
      role="dialog"
      aria-label={`${displayCity} — ${localizedCondition}`}
      onMouseEnter={clearHoverTimers}
      onMouseLeave={(event) => {
        if (event.relatedTarget && triggerRef.current?.contains(event.relatedTarget as Node)) {
          return;
        }
        scheduleHoverClose();
      }}
      style={
        layout.isMobileModal
          ? undefined
          : { top: `${layout.top}px`, left: `${layout.left}px`, width: `${POPOVER_WIDTH}px` }
      }
      className={cn(
        "motion-popover-in rounded-[16px] border border-border-strong bg-bg-elevated/[0.98] p-4 text-left text-text shadow-glass backdrop-blur-glass",
        layout.isMobileModal ? "relative z-10 w-[280px] max-w-[90vw]" : "fixed z-[var(--z-popover)]"
      )}
    >
      {/* Top Row: 32px Icon + Temp & Condition on same baseline + City below */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <WeatherIcon
            iconCode={data.iconCode}
            isDay={data.isDay}
            conditionKey={data.conditionKey}
            className="h-8 w-8 shrink-0 md:h-8 md:w-8"
          />
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="font-heading text-2xl leading-none font-bold text-text tabular-nums">
                {roundedTemp}°C
              </span>
              <span className="truncate text-sm font-semibold text-brand-red">
                {localizedCondition}
              </span>
            </div>
            <p className="mt-1 truncate text-xs text-muted">{displayCity}</p>
          </div>
        </div>

        {layout.isMobileModal && (
          <button
            type="button"
            onClick={() => setPopoverOpen(false)}
            aria-label={messages.weather.closePopoverAria}
            className="-mt-1 -mr-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-text"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="h-4 w-4"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Divider */}
      <div className="my-3 h-px bg-border" />

      {/* 2x2 Metrics Grid */}
      <dl className="grid grid-cols-2 gap-3 text-xs">
        <div>
          <dt className="text-muted">{messages.weather.feelsLike}</dt>
          <dd className="mt-0.5 text-sm font-semibold text-text tabular-nums">
            {roundedFeelsLike}°C
          </dd>
        </div>
        <div>
          <dt className="text-muted">{messages.weather.humidity}</dt>
          <dd className="mt-0.5 text-sm font-semibold text-text tabular-nums">
            {data.humidity !== undefined ? `${data.humidity}%` : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-muted">{messages.weather.wind}</dt>
          <dd className="mt-0.5 text-sm font-semibold text-text tabular-nums">
            {data.windKph !== undefined ? `${data.windKph} ${messages.weather.kph}` : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-muted">{messages.weather.skyLabel}</dt>
          <dd className="mt-0.5 text-sm font-semibold text-text">
            {data.isDay ? messages.weather.daytime : messages.weather.nighttime}
          </dd>
        </div>
      </dl>

      {/* Bottom Data Source Caption */}
      <p className="mt-3 border-t border-border pt-2.5 text-[11px] text-muted">
        {formatMessage(messages.weather.dataCaption, { provider: providerName })}
      </p>
    </div>
  );

  return (
    <>
      <div
        className={cn("inline-flex max-w-[190px] min-w-0 items-center", className)}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") {
            scheduleHoverOpen();
          }
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") {
            scheduleHoverClose();
          }
        }}
      >
        <button
          ref={triggerRef}
          type="button"
          title={summaryTooltip}
          aria-label={detailText}
          aria-expanded={popoverOpen}
          aria-controls={popoverOpen ? popoverId : undefined}
          onClick={() => {
            if (popoverOpen) {
              clearHoverTimers();
              setPopoverOpen(false);
            } else {
              openPopoverNow();
            }
          }}
          className="inline-flex min-h-8 max-w-full min-w-0 items-center gap-1.5 rounded-pill px-1.5 py-0.5 text-sm font-medium whitespace-nowrap text-text transition-colors hover:bg-surface-glass motion-reduce:transition-none"
        >
          <WeatherIcon
            iconCode={data.iconCode}
            isDay={data.isDay}
            conditionKey={data.conditionKey}
            className="shrink-0"
          />
          <span className="shrink-0 font-heading text-sm font-bold tabular-nums md:text-[15px]">
            {roundedTemp}°C
          </span>
          <span
            className={cn(
              "min-w-0 truncate text-xs text-muted md:text-sm",
              hideCityOnMd && "hidden lg:inline"
            )}
          >
            {displayCity}
          </span>
        </button>
      </div>

      {popoverOpen &&
        typeof document !== "undefined" &&
        createPortal(
          layout.isMobileModal ? (
            <div className="fixed inset-0 z-[var(--z-popover)] flex items-center justify-center p-4">
              <div
                aria-hidden="true"
                onClick={() => setPopoverOpen(false)}
                className="motion-drawer-backdrop fixed inset-0 bg-bg/60 backdrop-blur-xs"
              />
              {popoverCard}
            </div>
          ) : (
            popoverCard
          ),
          document.body
        )}
    </>
  );
}
