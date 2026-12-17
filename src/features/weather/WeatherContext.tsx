"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type {
  WeatherApiError,
  WeatherApiSuccess,
  WeatherCoordinates,
  WeatherData,
  WeatherErrorCode,
} from "@/types";
import type { WeatherStatus } from "./useWeather";

export interface WeatherContextValue {
  status: WeatherStatus;
  data: WeatherData | null;
  fallbackCity: string | null;
  errorCode: WeatherErrorCode | null;
}

const WEATHER_CACHE_KEY = "kbg:weather:v1";
const WEATHER_TTL_MS = 10 * 60 * 1000;
const LOCATION_CACHE_KEY = "kbg:loc";
const LOCATION_DENIED_KEY = "kbg:loc-denied";
const LOCATION_TTL_MS = 30 * 60 * 1000;
const GEOLOCATION_TIMEOUT_MS = 5000;

interface CachedWeatherSnapshot {
  status: WeatherStatus;
  data: WeatherData | null;
  fallbackCity: string | null;
  errorCode: WeatherErrorCode | null;
  savedAt: number;
}

interface CachedLocation {
  lat: number;
  lon: number;
  city?: string;
  savedAt: number;
}

const DEFAULT_STATE: WeatherContextValue = {
  status: "idle",
  data: null,
  fallbackCity: null,
  errorCode: null,
};

const WeatherContext = createContext<WeatherContextValue | null>(null);

let inFlightWeatherPromise: Promise<WeatherContextValue> | null = null;
let memorySnapshot: CachedWeatherSnapshot | null = null;

function roundCoord(value: number): number {
  return Math.round(value * 100) / 100;
}

function readWeatherCache(): CachedWeatherSnapshot | null {
  if (memorySnapshot && Date.now() - memorySnapshot.savedAt < WEATHER_TTL_MS) {
    return memorySnapshot;
  }
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedWeatherSnapshot>;
    if (
      typeof parsed.savedAt !== "number" ||
      Date.now() - parsed.savedAt >= WEATHER_TTL_MS ||
      !parsed.status
    ) {
      window.sessionStorage.removeItem(WEATHER_CACHE_KEY);
      return null;
    }
    const snap: CachedWeatherSnapshot = {
      status: parsed.status,
      data: parsed.data ?? null,
      fallbackCity: parsed.fallbackCity ?? null,
      errorCode: parsed.errorCode ?? null,
      savedAt: parsed.savedAt,
    };
    memorySnapshot = snap;
    return snap;
  } catch {
    return null;
  }
}

function writeWeatherCache(val: WeatherContextValue) {
  const snap: CachedWeatherSnapshot = {
    ...val,
    savedAt: Date.now(),
  };
  memorySnapshot = snap;
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(snap));
  } catch {
    // Ignore storage quota errors
  }
}

function readCachedLocation(): CachedLocation | null {
  try {
    const raw = window.localStorage.getItem(LOCATION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedLocation>;
    if (
      typeof parsed.lat !== "number" ||
      typeof parsed.lon !== "number" ||
      typeof parsed.savedAt !== "number" ||
      Date.now() - parsed.savedAt > LOCATION_TTL_MS
    ) {
      return null;
    }
    return {
      lat: roundCoord(parsed.lat),
      lon: roundCoord(parsed.lon),
      city: typeof parsed.city === "string" ? parsed.city : undefined,
      savedAt: parsed.savedAt,
    };
  } catch {
    return null;
  }
}

function writeCachedLocation(coords: WeatherCoordinates, city?: string) {
  try {
    window.localStorage.setItem(
      LOCATION_CACHE_KEY,
      JSON.stringify({
        lat: roundCoord(coords.lat),
        lon: roundCoord(coords.lon),
        city,
        savedAt: Date.now(),
      })
    );
  } catch {
    // Ignore
  }
}

function hasSessionDenial(): boolean {
  try {
    return window.sessionStorage.getItem(LOCATION_DENIED_KEY) === "1";
  } catch {
    return false;
  }
}

function markSessionDenial() {
  try {
    window.sessionStorage.setItem(LOCATION_DENIED_KEY, "1");
  } catch {
    // Ignore
  }
}

async function resolveGeolocationOnce(): Promise<WeatherCoordinates | null> {
  const cached = readCachedLocation();
  if (cached) return { lat: cached.lat, lon: cached.lon };

  const hasGeo =
    typeof navigator !== "undefined" && "geolocation" in navigator && !hasSessionDenial();
  if (!hasGeo) return null;

  // Only invoke geolocation automatically when permission was already granted by the user
  // to avoid triggering unsolicited browser prompts on initial load.
  let alreadyGranted = false;
  if ("permissions" in navigator && typeof navigator.permissions?.query === "function") {
    try {
      const perm = await navigator.permissions.query({ name: "geolocation" });
      alreadyGranted = perm.state === "granted";
    } catch {
      alreadyGranted = false;
    }
  }
  if (!alreadyGranted) return null;

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          lat: roundCoord(position.coords.latitude),
          lon: roundCoord(position.coords.longitude),
        };
        writeCachedLocation(coords);
        resolve(coords);
      },
      (geoError) => {
        if (geoError.code === geoError.PERMISSION_DENIED) {
          markSessionDenial();
        }
        resolve(null);
      },
      {
        timeout: GEOLOCATION_TIMEOUT_MS,
        enableHighAccuracy: false,
        maximumAge: LOCATION_TTL_MS,
      }
    );
  });
}

async function fetchSingleWeather(): Promise<WeatherContextValue> {
  const existing = readWeatherCache();
  if (existing) {
    return {
      status: existing.status,
      data: existing.data,
      fallbackCity: existing.fallbackCity,
      errorCode: existing.errorCode,
    };
  }

  if (inFlightWeatherPromise) {
    return inFlightWeatherPromise;
  }

  inFlightWeatherPromise = (async () => {
    try {
      const coords = await resolveGeolocationOnce();
      const url = coords
        ? `/api/weather?lat=${encodeURIComponent(roundCoord(coords.lat))}&lon=${encodeURIComponent(roundCoord(coords.lon))}`
        : "/api/weather";

      const response = await fetch(url);
      if (!response.ok) {
        const errPayload = (await response.json().catch(() => null)) as WeatherApiError | null;
        const result: WeatherContextValue = {
          status: "error",
          data: null,
          fallbackCity: errPayload?.fallback?.city ?? null,
          errorCode: errPayload?.error?.code ?? "WEATHER_UPSTREAM_ERROR",
        };
        writeWeatherCache(result);
        return result;
      }

      const payload = (await response.json()) as WeatherApiSuccess;
      if (coords) {
        writeCachedLocation(coords, payload.data.city);
      }
      const result: WeatherContextValue = {
        status: "success",
        data: payload.data,
        fallbackCity: payload.data.city,
        errorCode: null,
      };
      writeWeatherCache(result);
      return result;
    } catch {
      const result: WeatherContextValue = {
        status: "error",
        data: null,
        fallbackCity: null,
        errorCode: "WEATHER_UPSTREAM_ERROR",
      };
      return result;
    } finally {
      inFlightWeatherPromise = null;
    }
  })();

  return inFlightWeatherPromise;
}

export function WeatherProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<WeatherContextValue>(DEFAULT_STATE);

  useEffect(() => {
    let active = true;
    const cached = readWeatherCache();
    if (cached) {
      queueMicrotask(() => {
        if (active) {
          setState({
            status: cached.status,
            data: cached.data,
            fallbackCity: cached.fallbackCity,
            errorCode: cached.errorCode,
          });
        }
      });
      return () => {
        active = false;
      };
    }

    queueMicrotask(() => {
      if (active)
        setState((prev) => (prev.status === "idle" ? { ...prev, status: "loading" } : prev));
    });

    void fetchSingleWeather().then((nextState) => {
      if (active) setState(nextState);
    });

    return () => {
      active = false;
    };
  }, []);

  return <WeatherContext.Provider value={state}>{children}</WeatherContext.Provider>;
}

export function useSharedWeatherContext(): WeatherContextValue | null {
  return useContext(WeatherContext);
}
