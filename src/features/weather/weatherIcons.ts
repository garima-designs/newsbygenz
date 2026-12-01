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

export interface MappedWmoCondition {
  condition: string;
  description: string;
  iconCode: string;
}

/**
 * Maps a WMO weather interpretation code from Open-Meteo into our
 * internal OpenWeather-compatible icon code and condition labels.
 */
export function mapWmoWeatherCode(wmoCode: number, isDay = true): MappedWmoCondition {
  const suffix = isDay ? "d" : "n";

  if (wmoCode === 0) {
    return { condition: "Clear", description: "clear sky", iconCode: `01${suffix}` };
  }
  if (wmoCode === 1 || wmoCode === 2) {
    return { condition: "Clouds", description: "partly cloudy", iconCode: `02${suffix}` };
  }
  if (wmoCode === 3) {
    return { condition: "Clouds", description: "overcast clouds", iconCode: `04${suffix}` };
  }
  if (wmoCode === 45 || wmoCode === 48) {
    return { condition: "Mist", description: "foggy", iconCode: `50${suffix}` };
  }
  if ((wmoCode >= 51 && wmoCode <= 57) || (wmoCode >= 80 && wmoCode <= 82)) {
    return { condition: "Rain", description: "light rain", iconCode: `09${suffix}` };
  }
  if (wmoCode >= 61 && wmoCode <= 67) {
    return { condition: "Rain", description: "rain", iconCode: `10${suffix}` };
  }
  if ((wmoCode >= 71 && wmoCode <= 77) || wmoCode === 85 || wmoCode === 86) {
    return { condition: "Snow", description: "snow", iconCode: `13${suffix}` };
  }
  if (wmoCode >= 95 && wmoCode <= 99) {
    return { condition: "Thunderstorm", description: "thunderstorm", iconCode: `11${suffix}` };
  }

  return { condition: "Clouds", description: "partly cloudy", iconCode: `02${suffix}` };
}
