"use client";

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

  const isLoading = status === "idle" || status === "locating" || status === "loading";

  if (isLoading && !data) {
    const label = status === "locating" ? messages.weather.locating : messages.weather.loading;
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
        ? `${messages.weather.unavailable} (${errorCode}) — ${fallbackCity}`
        : `${messages.weather.unavailable} — ${fallbackCity}`;

    return (
      <div
        title={errorTooltip}
        aria-label={`${messages.weather.locationPrefix}: ${fallbackCity}`}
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
  const isDevFallback = process.env.NODE_ENV === "development" && data.provider === "open-meteo";
  const displayCity = data.city === "Your area" ? messages.weather.yourArea : data.city;
  const detailText = `${roundedTemp}°C · ${displayCity}, ${data.description}, ${messages.weather.feelsLike} ${roundedFeelsLike}°C${isDevFallback ? ` (${messages.weather.devFallback})` : ""}`;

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
      <span className="min-w-0 truncate text-muted">{displayCity}</span>
    </div>
  );
}
