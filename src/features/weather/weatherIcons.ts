import type { WeatherConditionKey } from "@/types";

export type WeatherIconName =
  | "clear-day"
  | "clear-night"
  | "partly-cloudy-day"
  | "partly-cloudy-night"
  | "cloudy"
  | "drizzle"
  | "rain"
  | "heavy-rain"
  | "thunderstorm"
  | "snow"
  | "fog";

export interface MappedWeatherCondition {
  conditionKey: WeatherConditionKey;
  condition: string;
  description: string;
  iconCode: string;
}

/**
 * Maps a canonical conditionKey and/or OpenWeatherMap icon code (e.g. "01d", "10n")
 * to an internal semantic icon variant so UI never depends on external icon URLs.
 */
export function mapOpenWeatherIcon(
  iconCode: string,
  isDay?: boolean,
  conditionKey?: WeatherConditionKey
): WeatherIconName {
  const normalized = iconCode.trim().toLowerCase();
  const code = normalized.slice(0, 2);
  const daytime = isDay ?? !normalized.endsWith("n");

  if (conditionKey) {
    switch (conditionKey) {
      case "clear":
        return daytime ? "clear-day" : "clear-night";
      case "partly-cloudy":
        return daytime ? "partly-cloudy-day" : "partly-cloudy-night";
      case "cloudy":
        return "cloudy";
      case "drizzle":
        return "drizzle";
      case "rain":
        return "rain";
      case "heavy-rain":
        return "heavy-rain";
      case "thunderstorm":
        return "thunderstorm";
      case "snow":
        return "snow";
      case "fog":
      case "haze":
      case "mist":
        return "fog";
    }
  }

  switch (code) {
    case "01":
      return daytime ? "clear-day" : "clear-night";
    case "02":
      return daytime ? "partly-cloudy-day" : "partly-cloudy-night";
    case "03":
    case "04":
      return "cloudy";
    case "09":
      return "drizzle";
    case "10":
      return "rain";
    case "11":
      return "thunderstorm";
    case "13":
      return "snow";
    case "50":
      return "fog";
    default:
      return daytime ? "partly-cloudy-day" : "partly-cloudy-night";
  }
}

/**
 * Maps an OpenWeather condition ID (https://openweathermap.org/weather-conditions)
 * into our canonical condition set.
 */
export function mapOpenWeatherConditionId(
  weatherId: number,
  isDay = true,
  fallbackMain?: string,
  fallbackDescription?: string
): MappedWeatherCondition {
  const suffix = isDay ? "d" : "n";

  if (weatherId >= 200 && weatherId <= 232) {
    return {
      conditionKey: "thunderstorm",
      condition: "Thunderstorm",
      description: fallbackDescription || "thunderstorm",
      iconCode: `11${suffix}`,
    };
  }
  if (weatherId >= 300 && weatherId <= 321) {
    return {
      conditionKey: "drizzle",
      condition: "Drizzle",
      description: fallbackDescription || "light drizzle",
      iconCode: `09${suffix}`,
    };
  }
  if ((weatherId >= 502 && weatherId <= 511) || (weatherId >= 522 && weatherId <= 531)) {
    return {
      conditionKey: "heavy-rain",
      condition: "Heavy rain",
      description: fallbackDescription || "heavy rain",
      iconCode: `10${suffix}`,
    };
  }
  if (weatherId >= 500 && weatherId <= 531) {
    return {
      conditionKey: "rain",
      condition: "Rain",
      description: fallbackDescription || "light rain",
      iconCode: `10${suffix}`,
    };
  }
  if (weatherId >= 600 && weatherId <= 622) {
    return {
      conditionKey: "snow",
      condition: "Snow",
      description: fallbackDescription || "snow",
      iconCode: `13${suffix}`,
    };
  }
  if (weatherId === 711 || weatherId === 721) {
    return {
      conditionKey: "haze",
      condition: "Haze",
      description: fallbackDescription || "haze",
      iconCode: `50${suffix}`,
    };
  }
  if (weatherId === 741 || (weatherId >= 751 && weatherId <= 781)) {
    return {
      conditionKey: "fog",
      condition: "Fog",
      description: fallbackDescription || "fog",
      iconCode: `50${suffix}`,
    };
  }
  if (weatherId === 701 || weatherId === 731) {
    return {
      conditionKey: "mist",
      condition: "Mist",
      description: fallbackDescription || "mist",
      iconCode: `50${suffix}`,
    };
  }
  if (weatherId === 800) {
    return {
      conditionKey: "clear",
      condition: "Clear",
      description: fallbackDescription || "clear sky",
      iconCode: `01${suffix}`,
    };
  }
  if (weatherId === 801 || weatherId === 802) {
    return {
      conditionKey: "partly-cloudy",
      condition: "Partly cloudy",
      description: fallbackDescription || "partly cloudy",
      iconCode: `02${suffix}`,
    };
  }
  if (weatherId === 803 || weatherId === 804) {
    return {
      conditionKey: "cloudy",
      condition: "Cloudy",
      description: fallbackDescription || "overcast clouds",
      iconCode: `04${suffix}`,
    };
  }

  return {
    conditionKey: "partly-cloudy",
    condition: fallbackMain || "Partly cloudy",
    description: fallbackDescription || "partly cloudy",
    iconCode: `02${suffix}`,
  };
}

/**
 * Maps a WMO weather interpretation code (and optional precipitation mm) from
 * Open-Meteo into our canonical condition set and OpenWeather-compatible icon codes.
 */
export function mapWmoWeatherCode(
  wmoCode: number,
  isDay = true,
  precipitationMm = 0
): MappedWeatherCondition {
  const suffix = isDay ? "d" : "n";

  if (wmoCode === 0) {
    return {
      conditionKey: "clear",
      condition: "Clear",
      description: "clear sky",
      iconCode: `01${suffix}`,
    };
  }
  if (wmoCode === 1 || wmoCode === 2) {
    return {
      conditionKey: "partly-cloudy",
      condition: "Partly cloudy",
      description: "partly cloudy",
      iconCode: `02${suffix}`,
    };
  }
  if (wmoCode === 3) {
    return {
      conditionKey: "cloudy",
      condition: "Cloudy",
      description: "overcast clouds",
      iconCode: `04${suffix}`,
    };
  }
  if (wmoCode === 45 || wmoCode === 48) {
    return {
      conditionKey: "fog",
      condition: "Fog",
      description: "fog",
      iconCode: `50${suffix}`,
    };
  }
  if (wmoCode >= 51 && wmoCode <= 57) {
    return {
      conditionKey: "drizzle",
      condition: "Drizzle",
      description: "light drizzle",
      iconCode: `09${suffix}`,
    };
  }
  if (
    wmoCode === 65 ||
    wmoCode === 67 ||
    wmoCode === 82 ||
    ((wmoCode === 61 || wmoCode === 63 || wmoCode === 80 || wmoCode === 81) && precipitationMm >= 6)
  ) {
    return {
      conditionKey: "heavy-rain",
      condition: "Heavy rain",
      description: "heavy rain",
      iconCode: `10${suffix}`,
    };
  }
  if (wmoCode === 61 || wmoCode === 63 || wmoCode === 66 || wmoCode === 80 || wmoCode === 81) {
    return {
      conditionKey: "rain",
      condition: "Rain",
      description: "light rain",
      iconCode: `10${suffix}`,
    };
  }
  if ((wmoCode >= 71 && wmoCode <= 77) || wmoCode === 85 || wmoCode === 86) {
    return {
      conditionKey: "snow",
      condition: "Snow",
      description: "snow",
      iconCode: `13${suffix}`,
    };
  }
  if (wmoCode >= 95 && wmoCode <= 99) {
    return {
      conditionKey: "thunderstorm",
      condition: "Thunderstorm",
      description: "thunderstorm",
      iconCode: `11${suffix}`,
    };
  }

  return {
    conditionKey: "partly-cloudy",
    condition: "Partly cloudy",
    description: "partly cloudy",
    iconCode: `02${suffix}`,
  };
}
