export type WeatherLocationSource = "browser" | "ip" | "default";

export type WeatherProviderName = "openweather" | "open-meteo";

export type WeatherConditionKey =
  | "clear"
  | "partly-cloudy"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "heavy-rain"
  | "thunderstorm"
  | "snow"
  | "mist"
  | "haze";

export type WeatherErrorCode =
  "WEATHER_KEY_MISSING" | "WEATHER_KEY_INVALID" | "INVALID_COORDINATES" | "WEATHER_UPSTREAM_ERROR";

export interface WeatherCoordinates {
  lat: number;
  lon: number;
}

export interface WeatherData {
  tempC: number;
  feelsLikeC: number;
  conditionKey?: WeatherConditionKey;
  condition: string;
  description: string;
  iconCode: string;
  isDay: boolean;
  humidity?: number;
  windKph?: number;
  city: string;
  state?: string;
  country?: string;
  provider?: WeatherProviderName;
}

export interface WeatherApiSuccess {
  data: WeatherData;
  source: WeatherLocationSource;
  provider?: WeatherProviderName;
}

export interface WeatherApiError {
  error: {
    code: WeatherErrorCode;
    message: string;
  };
  fallback?: {
    city: string;
  };
}

export type WeatherApiResponse = WeatherApiSuccess | WeatherApiError;
