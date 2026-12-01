export type WeatherIconName =
  | "clear-day"
  | "clear-night"
  | "partly-cloudy-day"
  | "partly-cloudy-night"
  | "cloudy"
  | "rain"
  | "thunderstorm"
  | "snow"
  | "mist";

/**
 * Maps an OpenWeatherMap icon code (e.g. "01d", "10n") to an internal
 * semantic icon name so UI never depends on external icon URLs.
 */
export function mapOpenWeatherIcon(iconCode: string, isDay?: boolean): WeatherIconName {
  const normalized = iconCode.trim().toLowerCase();
  const code = normalized.slice(0, 2);
  const daytime = isDay ?? !normalized.endsWith("n");

  switch (code) {
    case "01":
      return daytime ? "clear-day" : "clear-night";
    case "02":
      return daytime ? "partly-cloudy-day" : "partly-cloudy-night";
    case "03":
    case "04":
      return "cloudy";
    case "09":
    case "10":
      return "rain";
    case "11":
      return "thunderstorm";
    case "13":
      return "snow";
    case "50":
      return "mist";
    default:
      return daytime ? "partly-cloudy-day" : "partly-cloudy-night";
  }
}
