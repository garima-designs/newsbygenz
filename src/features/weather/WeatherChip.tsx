"use client";

import { cn } from "@/lib/utils";
import { useWeather } from "./useWeather";
import { WeatherIcon } from "./WeatherIcon";

interface WeatherChipProps {
  className?: string;
}

export function WeatherChip({ className }: WeatherChipProps) {
  const { status, data, fallbackCity, errorCode } = useWeather();

  const isLoading = status === "idle" || status === "locating" || status === "loading";

  if (isLoading && !data) {
    const label = status === "locating" ? "Locating weather..." : "Loading weather";
    return (
      <div
        role="status"
        aria-label={label}
        title={label}
        className={cn(
          "inline-flex max-w-[168px] min-w-0 items-center gap-1.5 text-sm font-medium whitespace-nowrap text-muted md:min-w-[104px]",
          className
        )}
      >
        <span
          aria-hidden="true"
          className="h-4 w-4 shrink-0 animate-pulse rounded-full bg-border-strong motion-reduce:animate-none"
        />
        <span
          aria-hidden="true"
          className="h-3.5 w-20 animate-pulse rounded-pill bg-border motion-reduce:animate-none"
        />
        <span className="sr-only">{label}</span>
      </div>
    );
  }

  if (status === "error" || !data) {
    if (!fallbackCity) {
      return (
        <div
          className={cn("max-w-[168px] min-w-0 md:min-w-[104px]", className)}
          aria-hidden="true"
        />
      );
    }

    const isDev = process.env.NODE_ENV === "development";
    const errorTooltip =
      isDev && errorCode
        ? `Weather unavailable (${errorCode}) — ${fallbackCity}`
        : `Weather unavailable — ${fallbackCity}`;

    return (
      <div
        title={errorTooltip}
        aria-label={`Location: ${fallbackCity}`}
        className={cn(
          "inline-flex max-w-[168px] min-w-0 items-center gap-1.5 text-sm font-medium whitespace-nowrap text-muted md:min-w-[104px]",
          className
        )}
      >
        <WeatherIcon iconCode="03d" isDay className="shrink-0 opacity-75" />
        <span className="min-w-0 truncate text-text">{fallbackCity}</span>
      </div>
    );
  }

  const roundedTemp = Math.round(data.tempC);
  const roundedFeelsLike = Math.round(data.feelsLikeC);
  const detailText = `${roundedTemp}°C in ${data.city}, ${data.description}, feels like ${roundedFeelsLike}°C`;

  return (
    <div
      title={detailText}
      aria-label={detailText}
      className={cn(
        "inline-flex max-w-[168px] min-w-0 items-center gap-1.5 text-sm font-medium whitespace-nowrap text-text md:min-w-[104px]",
        className
      )}
    >
      <WeatherIcon iconCode={data.iconCode} isDay={data.isDay} className="shrink-0" />
      <span className="shrink-0 font-semibold tabular-nums">{roundedTemp}°C</span>
      <span className="min-w-0 truncate text-muted">{data.city}</span>
    </div>
  );
}
