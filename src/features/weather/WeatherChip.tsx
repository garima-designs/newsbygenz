"use client";

import { useEffect, useRef, useState } from "react";
import { useMessages } from "@/i18n/context";
import { cn } from "@/lib/utils";
import { useWeather } from "./useWeather";
import { WeatherIcon } from "./WeatherIcon";

interface WeatherChipProps {
  className?: string;
}

export function WeatherChip({ className }: WeatherChipProps) {
  const { status, data, fallbackCity, errorCode } = useWeather();
  const messages = useMessages();
  const [popoverOpen, setPopoverOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!popoverOpen) return;

    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setPopoverOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPopoverOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [popoverOpen]);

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
        <span className="min-w-0 truncate text-text">{fallbackCity}</span>
      </div>
    );
  }

  const roundedTemp = Math.round(data.tempC);
  const roundedFeelsLike = Math.round(data.feelsLikeC);
  const localizedCondition =
    (data.conditionKey && messages.weather.conditions[data.conditionKey]) || data.condition;
  const displayCity = data.city === "Your area" ? messages.weather.yourArea : data.city;
  const isFallback = data.provider === "open-meteo";
  const summaryTooltip = `${localizedCondition}, ${messages.weather.feelsLike} ${roundedFeelsLike}°C`;
  const detailText = `${roundedTemp}°C · ${displayCity} (${summaryTooltip})${isFallback ? ` [${messages.weather.devFallback}]` : ""}`;

  return (
    <div
      ref={containerRef}
      className={cn(
        "group/weather relative inline-flex max-w-[190px] min-w-0 items-center",
        className
      )}
      onMouseEnter={() => setPopoverOpen(true)}
      onMouseLeave={() => setPopoverOpen(false)}
    >
      <button
        type="button"
        title={summaryTooltip}
        aria-label={detailText}
        aria-expanded={popoverOpen}
        onClick={() => setPopoverOpen((prev) => !prev)}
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
        <span className="min-w-0 truncate text-xs text-muted md:text-sm">{displayCity}</span>
      </button>

      {popoverOpen && (
        <div
          role="dialog"
          aria-label={`${displayCity} — ${localizedCondition}`}
          className="absolute top-full right-0 z-50 mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-card-sm border border-border bg-surface-glass-strong p-3.5 text-left shadow-glass backdrop-blur-glass md:right-auto md:left-0"
        >
          <div className="flex items-center gap-3 border-b border-border pb-2.5">
            <WeatherIcon
              iconCode={data.iconCode}
              isDay={data.isDay}
              conditionKey={data.conditionKey}
              className="h-8 w-8 shrink-0 md:h-9 md:w-9"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-1.5">
                <span className="font-heading text-xl font-bold text-text tabular-nums">
                  {roundedTemp}°C
                </span>
                <span className="truncate text-xs font-semibold text-brand-red">
                  {localizedCondition}
                </span>
              </div>
              <p className="truncate text-xs text-muted">{displayCity}</p>
            </div>
          </div>

          <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
            <div>
              <dt className="text-muted">{messages.weather.feelsLike}</dt>
              <dd className="font-semibold text-text tabular-nums">{roundedFeelsLike}°C</dd>
            </div>
            {data.humidity !== undefined && (
              <div>
                <dt className="text-muted">{messages.weather.humidity}</dt>
                <dd className="font-semibold text-text tabular-nums">{data.humidity}%</dd>
              </div>
            )}
            {data.windKph !== undefined && (
              <div>
                <dt className="text-muted">{messages.weather.wind}</dt>
                <dd className="font-semibold text-text tabular-nums">
                  {data.windKph} {messages.weather.kph}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-muted">{messages.weather.sourceLabel}</dt>
              <dd className="font-semibold text-text">
                {data.provider === "open-meteo" ? "Open-Meteo" : "OpenWeather"}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </div>
  );
}
