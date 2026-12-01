import { mapWmoWeatherCode } from "@/features/weather/weatherIcons";
import { DEFAULT_WEATHER_LOCATION, WEATHER_CACHE_REVALIDATE_SECONDS } from "@/lib/constants";
import type {
  WeatherCoordinates,
  WeatherData,
  WeatherErrorCode,
  WeatherLocationSource,
  WeatherProviderName,
} from "@/types";

export class WeatherServiceError extends Error {
  readonly code: WeatherErrorCode;
  readonly statusCode: number;

  constructor(code: WeatherErrorCode, message: string, statusCode: number) {
    super(message);
    this.name = "WeatherServiceError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface WeatherProvider {
  getCurrent(lat: number, lon: number): Promise<WeatherData>;
}

export interface IpGeoResult {
  lat: number;
  lon: number;
  city?: string;
}

export interface IpGeoProvider {
  lookup(ip: string): Promise<IpGeoResult | null>;
}

interface OpenWeatherCurrentPayload {
  name?: string;
  weather?: Array<{
    main?: string;
    description?: string;
    icon?: string;
  }>;
  main?: {
    temp?: number;
    feels_like?: number;
  };
  sys?: {
    country?: string;
    sunrise?: number;
    sunset?: number;
  };
  dt?: number;
}

interface OpenWeatherReverseGeoItem {
  name?: string;
  state?: string;
  country?: string;
}

interface IpWhoIsPayload {
  success?: boolean;
  latitude?: number;
  longitude?: number;
  city?: string;
}

interface OpenMeteoPayload {
  current?: {
    temperature_2m?: number;
    weather_code?: number;
    is_day?: number;
  };
}

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

function parseCoordinate(raw: string | null | undefined): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function isValidLatitude(lat: number): boolean {
  return Number.isFinite(lat) && lat >= -90 && lat <= 90;
}

export function isValidLongitude(lon: number): boolean {
  return Number.isFinite(lon) && lon >= -180 && lon <= 180;
}

export function roundCoordinate(value: number): number {
  return Math.round(value * 100) / 100;
}

export type CoordinateValidationResult =
  { ok: true; coords?: WeatherCoordinates } | { ok: false; message: string };

export function validateCoordinates(
  latRaw: string | null,
  lonRaw: string | null
): CoordinateValidationResult {
  const hasLat = latRaw !== null && latRaw.trim() !== "";
  const hasLon = lonRaw !== null && lonRaw.trim() !== "";

  if (!hasLat && !hasLon) {
    return { ok: true };
  }

  if (!hasLat || !hasLon) {
    return { ok: false, message: "Both lat and lon parameters must be provided together." };
  }

  const lat = parseCoordinate(latRaw);
  const lon = parseCoordinate(lonRaw);

  if (lat === undefined || lon === undefined || !isValidLatitude(lat) || !isValidLongitude(lon)) {
    return {
      ok: false,
      message: "Coordinates must be finite numbers within lat [-90, 90] and lon [-180, 180].",
    };
  }

  return {
    ok: true,
    coords: {
      lat: roundCoordinate(lat),
      lon: roundCoordinate(lon),
    },
  };
}

export function getDefaultWeatherLocation(): WeatherCoordinates & { city: string } {
  const envLat = parseCoordinate(process.env.WEATHER_DEFAULT_LAT);
  const envLon = parseCoordinate(process.env.WEATHER_DEFAULT_LON);

  return {
    city: process.env.WEATHER_DEFAULT_CITY?.trim() || DEFAULT_WEATHER_LOCATION.city,
    lat: envLat !== undefined && isValidLatitude(envLat) ? envLat : DEFAULT_WEATHER_LOCATION.lat,
    lon: envLon !== undefined && isValidLongitude(envLon) ? envLon : DEFAULT_WEATHER_LOCATION.lon,
  };
}

function isPrivateOrLocalIp(ip: string): boolean {
  const normalized = ip.trim().toLowerCase();
  if (
    !normalized ||
    normalized === "::1" ||
    normalized === "localhost" ||
    normalized.startsWith("127.") ||
    normalized.startsWith("10.") ||
    normalized.startsWith("192.168.") ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    normalized.startsWith("fe80:")
  ) {
    return true;
  }

  if (normalized.startsWith("172.")) {
    const secondOctet = Number.parseInt(normalized.split(".")[1] ?? "", 10);
    if (secondOctet >= 16 && secondOctet <= 31) {
      return true;
    }
  }

  return false;
}

export class IpWhoIsGeoProvider implements IpGeoProvider {
  private readonly fetchImpl: FetchLike;

  constructor(fetchImpl: FetchLike = fetch) {
    this.fetchImpl = fetchImpl;
  }

  async lookup(ip: string): Promise<IpGeoResult | null> {
    if (isPrivateOrLocalIp(ip)) {
      return null;
    }

    try {
      const url = `https://ipwho.is/${encodeURIComponent(ip)}`;
      const response = await this.fetchImpl(url, {
        signal: AbortSignal.timeout(2000),
        next: { revalidate: WEATHER_CACHE_REVALIDATE_SECONDS },
      } as RequestInit);

      if (!response.ok) return null;
      const payload = (await response.json()) as IpWhoIsPayload;

      if (
        !payload.success ||
        typeof payload.latitude !== "number" ||
        typeof payload.longitude !== "number" ||
        !isValidLatitude(payload.latitude) ||
        !isValidLongitude(payload.longitude)
      ) {
        return null;
      }

      return {
        lat: roundCoordinate(payload.latitude),
        lon: roundCoordinate(payload.longitude),
        city: payload.city?.trim() || undefined,
      };
    } catch {
      return null;
    }
  }
}

export class OpenWeatherProvider implements WeatherProvider {
  private readonly apiKey: string | undefined;
  private readonly fetchImpl: FetchLike;

  constructor(
    apiKey: string | undefined = process.env.OPENWEATHER_API_KEY,
    fetchImpl: FetchLike = fetch
  ) {
    this.apiKey = apiKey?.trim() || undefined;
    this.fetchImpl = fetchImpl;
  }

  async getCurrent(lat: number, lon: number): Promise<WeatherData> {
    if (!this.apiKey) {
      throw new WeatherServiceError(
        "WEATHER_KEY_MISSING",
        "OPENWEATHER_API_KEY is not configured on the server.",
        503
      );
    }

    const roundedLat = roundCoordinate(lat);
    const roundedLon = roundCoordinate(lon);

    const weatherUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${roundedLat}&lon=${roundedLon}&units=metric&appid=${encodeURIComponent(this.apiKey)}`;
    const reverseGeoUrl = `https://api.openweathermap.org/geo/1.0/reverse?lat=${roundedLat}&lon=${roundedLon}&limit=1&appid=${encodeURIComponent(this.apiKey)}`;

    const weatherPromise = this.fetchImpl(weatherUrl, {
      signal: AbortSignal.timeout(5000),
      next: { revalidate: WEATHER_CACHE_REVALIDATE_SECONDS },
    } as RequestInit);

    const reverseGeoPromise = this.fetchImpl(reverseGeoUrl, {
      signal: AbortSignal.timeout(5000),
      next: { revalidate: WEATHER_CACHE_REVALIDATE_SECONDS },
    } as RequestInit).catch(() => null);

    const [weatherRes, reverseGeoRes] = await Promise.all([weatherPromise, reverseGeoPromise]);

    if (weatherRes.status === 401) {
      throw new WeatherServiceError(
        "WEATHER_KEY_INVALID",
        "Weather provider rejected the server API key.",
        502
      );
    }

    if (!weatherRes.ok) {
      throw new WeatherServiceError(
        "WEATHER_UPSTREAM_ERROR",
        "Failed to retrieve weather data from upstream provider.",
        502
      );
    }

    const currentPayload = (await weatherRes.json()) as OpenWeatherCurrentPayload;

    let geoItem: OpenWeatherReverseGeoItem | undefined;
    if (reverseGeoRes && reverseGeoRes.ok) {
      try {
        const geoList = (await reverseGeoRes.json()) as OpenWeatherReverseGeoItem[];
        if (Array.isArray(geoList) && geoList.length > 0) {
          geoItem = geoList[0];
        }
      } catch {
        geoItem = undefined;
      }
    }

    const weatherEntry = currentPayload.weather?.[0];
    const iconCode = weatherEntry?.icon || "01d";
    const temp = currentPayload.main?.temp;
    const feelsLike = currentPayload.main?.feels_like;

    if (typeof temp !== "number") {
      throw new WeatherServiceError(
        "WEATHER_UPSTREAM_ERROR",
        "Upstream weather response did not include temperature data.",
        502
      );
    }

    const sunrise = currentPayload.sys?.sunrise;
    const sunset = currentPayload.sys?.sunset;
    const dt = currentPayload.dt;
    const isDay =
      typeof dt === "number" && typeof sunrise === "number" && typeof sunset === "number"
        ? dt >= sunrise && dt < sunset
        : !iconCode.endsWith("n");

    const city =
      geoItem?.name?.trim() || currentPayload.name?.trim() || getDefaultWeatherLocation().city;

    return {
      tempC: Math.round(temp),
      feelsLikeC: Math.round(typeof feelsLike === "number" ? feelsLike : temp),
      condition: weatherEntry?.main || "Clear",
      description: weatherEntry?.description || "Clear sky",
      iconCode,
      isDay,
      city,
      state: geoItem?.state?.trim() || undefined,
      country: geoItem?.country?.trim() || currentPayload.sys?.country?.trim() || undefined,
      provider: "openweather",
    };
  }
}

export class OpenMeteoProvider implements WeatherProvider {
  private readonly fetchImpl: FetchLike;
  private readonly fallbackCity: string;

  constructor(fetchImpl: FetchLike = fetch, fallbackCity = "") {
    this.fetchImpl = fetchImpl;
    this.fallbackCity = fallbackCity.trim();
  }

  async getCurrent(lat: number, lon: number): Promise<WeatherData> {
    const roundedLat = roundCoordinate(lat);
    const roundedLon = roundCoordinate(lon);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${roundedLat}&longitude=${roundedLon}&current=temperature_2m,weather_code,is_day`;

    const response = await this.fetchImpl(url, {
      signal: AbortSignal.timeout(5000),
      next: { revalidate: WEATHER_CACHE_REVALIDATE_SECONDS },
    } as RequestInit);

    if (!response.ok) {
      throw new WeatherServiceError(
        "WEATHER_UPSTREAM_ERROR",
        "Failed to retrieve weather data from Open-Meteo.",
        502
      );
    }

    const payload = (await response.json()) as OpenMeteoPayload;
    const temp = payload.current?.temperature_2m;

    if (typeof temp !== "number") {
      throw new WeatherServiceError(
        "WEATHER_UPSTREAM_ERROR",
        "Open-Meteo response did not include temperature data.",
        502
      );
    }

    const isDay = payload.current?.is_day !== 0;
    const wmoCode =
      typeof payload.current?.weather_code === "number" ? payload.current.weather_code : 0;
    const mapped = mapWmoWeatherCode(wmoCode, isDay);

    return {
      tempC: Math.round(temp),
      feelsLikeC: Math.round(temp),
      condition: mapped.condition,
      description: mapped.description,
      iconCode: mapped.iconCode,
      isDay,
      city: this.fallbackCity,
      provider: "open-meteo",
    };
  }
}

export interface ResolveWeatherOptions {
  coords?: WeatherCoordinates;
  headers?: Headers;
  weatherProvider?: WeatherProvider;
  fallbackWeatherProvider?: WeatherProvider;
  ipGeoProvider?: IpGeoProvider;
  allowDevFallback?: boolean;
}

export interface ResolvedWeatherResult {
  data: WeatherData;
  source: WeatherLocationSource;
  provider?: WeatherProviderName;
}

function getHeader(headers: Headers | undefined, name: string): string | null {
  return headers?.get(name) ?? null;
}

export async function resolveLocationFromRequest(
  options: Pick<ResolveWeatherOptions, "coords" | "headers" | "ipGeoProvider">
): Promise<{ lat: number; lon: number; fallbackCity: string; source: WeatherLocationSource }> {
  const defaultLoc = getDefaultWeatherLocation();

  if (options.coords) {
    return {
      lat: roundCoordinate(options.coords.lat),
      lon: roundCoordinate(options.coords.lon),
      fallbackCity: defaultLoc.city,
      source: "browser",
    };
  }

  // 1) Hosting-injected geo headers (e.g. Vercel edge)
  const headerLat = parseCoordinate(getHeader(options.headers, "x-vercel-ip-latitude"));
  const headerLon = parseCoordinate(getHeader(options.headers, "x-vercel-ip-longitude"));
  const headerCity = getHeader(options.headers, "x-vercel-ip-city")?.trim();

  if (
    headerLat !== undefined &&
    headerLon !== undefined &&
    isValidLatitude(headerLat) &&
    isValidLongitude(headerLon)
  ) {
    return {
      lat: roundCoordinate(headerLat),
      lon: roundCoordinate(headerLon),
      fallbackCity: headerCity || defaultLoc.city,
      source: "ip",
    };
  }

  // 2) x-forwarded-for IP lookup via swappable IpGeoProvider
  const forwardedFor = getHeader(options.headers, "x-forwarded-for");
  const clientIp = forwardedFor?.split(",")[0]?.trim();
  if (clientIp) {
    const ipGeoProvider = options.ipGeoProvider ?? new IpWhoIsGeoProvider();
    const ipResult = await ipGeoProvider.lookup(clientIp);
    if (ipResult) {
      return {
        lat: roundCoordinate(ipResult.lat),
        lon: roundCoordinate(ipResult.lon),
        fallbackCity: ipResult.city || defaultLoc.city,
        source: "ip",
      };
    }
  }

  // 3) Final fallback to configured default location (Mohali)
  return {
    lat: defaultLoc.lat,
    lon: defaultLoc.lon,
    fallbackCity: defaultLoc.city,
    source: "default",
  };
}

export async function resolveWeatherForRequest(
  options: ResolveWeatherOptions = {}
): Promise<ResolvedWeatherResult> {
  const location = await resolveLocationFromRequest(options);
  const weatherProvider = options.weatherProvider ?? new OpenWeatherProvider();
  const canUseDevFallback = options.allowDevFallback ?? process.env.NODE_ENV === "development";

  try {
    const weather = await weatherProvider.getCurrent(location.lat, location.lon);
    const provider = weather.provider ?? "openweather";

    return {
      data: {
        ...weather,
        provider,
        city: weather.city || location.fallbackCity,
      },
      source: location.source,
      provider,
    };
  } catch (error) {
    const isInvalidKey =
      error instanceof WeatherServiceError && error.code === "WEATHER_KEY_INVALID";

    if (!isInvalidKey || !canUseDevFallback) {
      throw error;
    }

    const fallbackProvider = options.fallbackWeatherProvider ?? new OpenMeteoProvider();
    const weather = await fallbackProvider.getCurrent(location.lat, location.lon);
    const headerCity = getHeader(options.headers, "x-vercel-ip-city")?.trim();
    const resolvedFallbackCity =
      location.source === "browser" ? headerCity || "Your area" : location.fallbackCity;

    return {
      data: {
        ...weather,
        provider: "open-meteo",
        city: weather.city || resolvedFallbackCity,
      },
      source: location.source,
      provider: "open-meteo",
    };
  }
}
