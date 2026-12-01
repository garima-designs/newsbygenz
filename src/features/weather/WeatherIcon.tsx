import { cn } from "@/lib/utils";
import type { WeatherConditionKey } from "@/types";
import { mapOpenWeatherIcon } from "./weatherIcons";

interface WeatherIconProps {
  iconCode: string;
  isDay?: boolean;
  conditionKey?: WeatherConditionKey;
  className?: string;
}

export function WeatherIcon({ iconCode, isDay, conditionKey, className }: WeatherIconProps) {
  const variant = mapOpenWeatherIcon(iconCode, isDay, conditionKey);
  const baseClass = cn("h-5 w-5 md:h-[22px] md:w-[22px]", className);

  switch (variant) {
    case "clear-day":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={baseClass}>
          <g
            className="weather-spin-slow text-brand-yellow"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
          >
            <path d="M12 2.2v2.1M12 19.7v2.1M4.9 4.9l1.5 1.5M17.6 17.6l1.5 1.5M2.2 12h2.1M19.7 12h2.1M4.9 19.1l1.5-1.5M17.6 6.4l1.5-1.5" />
          </g>
          <circle
            cx="12"
            cy="12"
            r="4.6"
            className="fill-brand-yellow stroke-brand-yellow"
            strokeWidth={1.2}
          />
        </svg>
      );

    case "clear-night":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={baseClass}>
          <path
            d="M14.5 3.6a7.5 7.5 0 1 0 6.9 10.4 6.2 6.2 0 0 1-6.9-10.4Z"
            className="fill-brand-yellow/90 stroke-brand-yellow"
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
          <circle cx="18.5" cy="5.5" r="0.9" className="fill-brand-yellow" />
          <circle cx="20.4" cy="8.8" r="0.7" className="fill-brand-yellow/80" />
        </svg>
      );

    case "partly-cloudy-day":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={baseClass}>
          <g
            className="weather-spin-slow text-brand-yellow"
            stroke="currentColor"
            strokeWidth={1.6}
            strokeLinecap="round"
          >
            <path d="M9.5 2.5v1.6M4.3 4.6l1.1 1.1M14.7 4.6l-1.1 1.1M2.2 9.8h1.6" />
          </g>
          <circle cx="9.5" cy="9.8" r="3.4" className="fill-brand-yellow" />
          <path
            d="M7.5 19.5h8.6a3.4 3.4 0 0 0 .4-6.77A4.6 4.6 0 0 0 7.6 11.9a3.8 3.8 0 0 0-.1 7.6Z"
            className="fill-surface-glass-strong stroke-muted"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
        </svg>
      );

    case "partly-cloudy-night":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={baseClass}>
          <path
            d="M9.2 4.2a4.6 4.6 0 0 0 4.8 5.9 4.2 4.2 0 0 1-4.8-5.9Z"
            className="fill-brand-yellow/90 stroke-brand-yellow"
            strokeWidth={1.3}
            strokeLinejoin="round"
          />
          <circle cx="14.5" cy="4.4" r="0.75" className="fill-brand-yellow" />
          <path
            d="M7.5 19.5h8.6a3.4 3.4 0 0 0 .4-6.77A4.6 4.6 0 0 0 7.6 11.9a3.8 3.8 0 0 0-.1 7.6Z"
            className="fill-surface-glass-strong stroke-muted"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
        </svg>
      );

    case "drizzle":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={baseClass}>
          <path
            d="M6.8 15.6h9.6a3.2 3.2 0 0 0 .4-6.38A4.4 4.4 0 0 0 8.3 8.4a3.6 3.6 0 0 0-1.5 7.2Z"
            className="fill-surface-glass-strong stroke-muted"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <g
            className="weather-rain-drop text-brand-blue"
            stroke="currentColor"
            strokeWidth={1.7}
            strokeLinecap="round"
          >
            <path d="m9.5 18.2-.7 1.8M14.5 18.2l-.7 1.8" />
          </g>
        </svg>
      );

    case "rain":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={baseClass}>
          <path
            d="M6.5 15h9.8a3.2 3.2 0 0 0 .4-6.38A4.5 4.5 0 0 0 8 7.8a3.6 3.6 0 0 0-1.5 7.2Z"
            className="fill-muted/20 stroke-muted"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <g
            className="weather-rain-drop text-brand-blue"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
          >
            <path d="m8.8 17.5-1 3M12.5 17.5l-1 3M16.2 17.5l-1 3" />
          </g>
        </svg>
      );

    case "heavy-rain":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={baseClass}>
          <path
            d="M6.2 14.5h10.4a3.2 3.2 0 0 0 .4-6.38A4.5 4.5 0 0 0 8.2 7.3a3.6 3.6 0 0 0-2 7.2Z"
            className="fill-muted/40 stroke-text/75"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <g
            className="weather-rain-drop text-brand-blue"
            stroke="currentColor"
            strokeWidth={1.9}
            strokeLinecap="round"
          >
            <path d="m7.6 17-1.1 3.4M10.8 17l-1.1 3.4M14 17l-1.1 3.4M17.2 17l-1.1 3.4" />
          </g>
        </svg>
      );

    case "thunderstorm":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={baseClass}>
          <path
            d="M6.2 14.6h10.2a3.2 3.2 0 0 0 .4-6.38A4.5 4.5 0 0 0 8 7.4a3.6 3.6 0 0 0-1.8 7.2Z"
            className="fill-muted/40 stroke-text/80"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <path
            d="M12.8 12.8 9.8 17.3h2.6l-1 3.7 3.8-5h-2.5l.1-3.2Z"
            className="weather-lightning fill-brand-yellow stroke-brand-yellow"
            strokeWidth={0.8}
            strokeLinejoin="round"
          />
        </svg>
      );

    case "snow":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={baseClass}>
          <path
            d="M6.5 15h9.8a3.2 3.2 0 0 0 .4-6.38A4.5 4.5 0 0 0 8 7.8a3.6 3.6 0 0 0-1.5 7.2Z"
            className="fill-surface-glass-strong stroke-muted"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <g className="fill-text/85">
            <circle cx="8.5" cy="18.5" r="1.1" />
            <circle cx="12.2" cy="20" r="1.1" />
            <circle cx="15.8" cy="18.5" r="1.1" />
          </g>
        </svg>
      );

    case "fog":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={baseClass}>
          <g className="weather-fog-line stroke-muted" strokeWidth={1.9} strokeLinecap="round">
            <path d="M4.5 8h13M3 12h18M5.5 16h13M7 19.5h8" />
          </g>
        </svg>
      );

    case "cloudy":
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={baseClass}>
          <path
            d="M9.5 14h8.2a2.6 2.6 0 0 0 .3-5.18A3.7 3.7 0 0 0 11 8.2a2.9 2.9 0 0 0-1.5 5.8Z"
            className="fill-muted/35 stroke-muted/80"
            strokeWidth={1.4}
            strokeLinejoin="round"
          />
          <path
            d="M6.5 18.2h9.2a3.1 3.1 0 0 0 .4-6.18A4.2 4.2 0 0 0 8 11.2a3.5 3.5 0 0 0-1.5 7Z"
            className="fill-surface-glass-strong stroke-muted"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}
