import { cn } from "@/lib/utils";
import { mapOpenWeatherIcon } from "./weatherIcons";

interface WeatherIconProps {
  iconCode: string;
  isDay?: boolean;
  className?: string;
}

export function WeatherIcon({ iconCode, isDay, className }: WeatherIconProps) {
  const variant = mapOpenWeatherIcon(iconCode, isDay);
  const sharedProps = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  switch (variant) {
    case "clear-day":
      return (
        <svg {...sharedProps} className={cn("h-4 w-4 text-brand-yellow", className)}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
      );

    case "clear-night":
      return (
        <svg {...sharedProps} className={cn("h-4 w-4 text-brand-yellow", className)}>
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      );

    case "partly-cloudy-day":
      return (
        <svg {...sharedProps} className={cn("h-4 w-4 text-brand-yellow", className)}>
          <path d="M12 2v2M4.93 4.93l1.41 1.41M20 12h2M19.07 4.93l-1.41 1.41M15.947 12.65a4 4 0 0 0-5.925-4.128" />
          <path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z" className="text-text" />
        </svg>
      );

    case "partly-cloudy-night":
      return (
        <svg {...sharedProps} className={cn("h-4 w-4 text-muted", className)}>
          <path d="M12 3a5 5 0 0 0 7 7" className="text-brand-yellow" />
          <path d="M13 21H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z" className="text-text" />
        </svg>
      );

    case "rain":
      return (
        <svg {...sharedProps} className={cn("h-4 w-4 text-brand-blue", className)}>
          <path
            d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"
            className="text-muted"
          />
          <path d="M8 19v2M12 19v2M16 19v2" />
        </svg>
      );

    case "thunderstorm":
      return (
        <svg {...sharedProps} className={cn("h-4 w-4 text-brand-yellow", className)}>
          <path
            d="M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973"
            className="text-muted"
          />
          <path d="m13 12-3 5h4l-3 5" />
        </svg>
      );

    case "snow":
      return (
        <svg {...sharedProps} className={cn("h-4 w-4 text-text", className)}>
          <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
          <path d="M8 19h.01M12 19h.01M16 19h.01M10 21h.01M14 21h.01" />
        </svg>
      );

    case "mist":
      return (
        <svg {...sharedProps} className={cn("h-4 w-4 text-muted", className)}>
          <path d="M4 10h16M2 14h20M5 18h14" />
        </svg>
      );

    case "cloudy":
    default:
      return (
        <svg {...sharedProps} className={cn("h-4 w-4 text-muted", className)}>
          <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
        </svg>
      );
  }
}
