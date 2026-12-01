export type WeatherLocationSource = "browser" | "ip" | "default";

export type WeatherErrorCode =
  "WEATHER_KEY_MISSING" | "WEATHER_KEY_INVALID" | "INVALID_COORDINATES" | "WEATHER_UPSTREAM_ERROR";

export interface WeatherCoordinates {
  lat: number;
  lon: number;
}

export interface WeatherData {
  tempC: number;
  feelsLikeC: number;
  condition: string;
  description: string;
  iconCode: string;
  isDay: boolean;
  city: string;
  state?: string;
  country?: string;
}

export interface WeatherApiSuccess {
  data: WeatherData;
  source: WeatherLocationSource;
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
