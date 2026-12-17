"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  WeatherApiError,
  WeatherApiSuccess,
  WeatherCoordinates,
  WeatherData,
  WeatherErrorCode,
} from "@/types";
import { useSharedWeatherContext } from "./WeatherContext";

export type WeatherStatus = "idle" | "locating" | "loading" | "success" | "error";

const LOCATION_CACHE_KEY = "kbg:loc";
const LOCATION_DENIED_KEY = "kbg:loc-denied";
const LOCATION_TTL_MS = 30 * 60 * 1000;
const REFRESH_INTERVAL_MS = 10 * 60 * 1000;
const GEOLOCATION_TIMEOUT_MS = 5000;

interface CachedLocation {
  lat: number;
  lon: number;
  city?: string;
  savedAt: number;
}

function roundCoord(value: number): number {
  return Math.round(value * 100) / 100;
}

function readCachedLocation(): CachedLocation | null {
  try {
    const raw = window.localStorage.getItem(LOCATION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedLocation>;
    if (
      typeof parsed.lat !== "number" ||
      typeof parsed.lon !== "number" ||
      typeof parsed.savedAt !== "number"
    ) {
      return null;
    }
    if (Date.now() - parsed.savedAt > LOCATION_TTL_MS) {
      window.localStorage.removeItem(LOCATION_CACHE_KEY);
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
    const entry: CachedLocation = {
      lat: roundCoord(coords.lat),
      lon: roundCoord(coords.lon),
      city,
      savedAt: Date.now(),
    };
    window.localStorage.setItem(LOCATION_CACHE_KEY, JSON.stringify(entry));
  } catch {
    // Ignore storage quota/privacy mode errors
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
    // Ignore storage errors
  }
}

export interface UseWeatherResult {
  status: WeatherStatus;
  data: WeatherData | null;
  fallbackCity: string | null;
  errorCode: WeatherErrorCode | null;
}

export function useWeather(): UseWeatherResult {
  const shared = useSharedWeatherContext();
  const [status, setStatus] = useState<WeatherStatus>("idle");
  const [data, setData] = useState<WeatherData | null>(null);
  const [fallbackCity, setFallbackCity] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<WeatherErrorCode | null>(null);

  const activeCoordsRef = useRef<WeatherCoordinates | null>(null);
  const lastFetchAtRef = useRef<number>(0);

  const fetchWeather = useCallback(
    async (coords: WeatherCoordinates | null, signal: AbortSignal) => {
      setStatus((prev) => (prev === "success" ? prev : "loading"));

      const url = coords
        ? `/api/weather?lat=${encodeURIComponent(roundCoord(coords.lat))}&lon=${encodeURIComponent(roundCoord(coords.lon))}`
        : "/api/weather";

      try {
        const response = await fetch(url, { signal });
        if (signal.aborted) return;

        lastFetchAtRef.current = Date.now();

        if (!response.ok) {
          const errPayload = (await response.json().catch(() => null)) as WeatherApiError | null;
          setErrorCode(errPayload?.error?.code ?? "WEATHER_UPSTREAM_ERROR");
          setFallbackCity(errPayload?.fallback?.city ?? null);
          setStatus("error");
          return;
        }

        const payload = (await response.json()) as WeatherApiSuccess;
        if (signal.aborted) return;

        setData(payload.data);
        setErrorCode(null);
        setFallbackCity(payload.data.city);
        setStatus("success");

        if (coords) {
          writeCachedLocation(coords, payload.data.city);
        }
      } catch (err) {
        if ((err as Error).name === "AbortError" || signal.aborted) return;
        setErrorCode("WEATHER_UPSTREAM_ERROR");
        setStatus("error");
      }
    },
    []
  );

  useEffect(() => {
    if (shared) return;
    const controller = new AbortController();

    async function initWeather() {
      const cached = readCachedLocation();
      if (cached) {
        const coords = { lat: cached.lat, lon: cached.lon };
        activeCoordsRef.current = coords;
        await fetchWeather(coords, controller.signal);
        return;
      }

      let alreadyGranted = false;
      if (
        typeof navigator !== "undefined" &&
        "geolocation" in navigator &&
        !hasSessionDenial() &&
        "permissions" in navigator &&
        typeof navigator.permissions?.query === "function"
      ) {
        try {
          const perm = await navigator.permissions.query({ name: "geolocation" });
          alreadyGranted = perm.state === "granted";
        } catch {
          alreadyGranted = false;
        }
      }

      if (!alreadyGranted) {
        activeCoordsRef.current = null;
        await fetchWeather(null, controller.signal);
        return;
      }

      setStatus("locating");

      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (controller.signal.aborted) return;
          const coords = {
            lat: roundCoord(position.coords.latitude),
            lon: roundCoord(position.coords.longitude),
          };
          activeCoordsRef.current = coords;
          writeCachedLocation(coords);
          void fetchWeather(coords, controller.signal);
        },
        (geoError) => {
          if (controller.signal.aborted) return;
          if (geoError.code === geoError.PERMISSION_DENIED) {
            markSessionDenial();
          }
          activeCoordsRef.current = null;
          void fetchWeather(null, controller.signal);
        },
        {
          timeout: GEOLOCATION_TIMEOUT_MS,
          enableHighAccuracy: false,
          maximumAge: LOCATION_TTL_MS,
        }
      );
    }

    const startTimer = window.setTimeout(() => {
      void initWeather();
    }, 0);

    const refreshInterval = window.setInterval(() => {
      if (!document.hidden) {
        void fetchWeather(activeCoordsRef.current, controller.signal);
      }
    }, REFRESH_INTERVAL_MS);

    function handleVisibilityChange() {
      if (
        !document.hidden &&
        lastFetchAtRef.current > 0 &&
        Date.now() - lastFetchAtRef.current >= REFRESH_INTERVAL_MS
      ) {
        void fetchWeather(activeCoordsRef.current, controller.signal);
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearTimeout(startTimer);
      window.clearInterval(refreshInterval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      controller.abort();
    };
  }, [fetchWeather, shared]);

  return shared ?? { status, data, fallbackCity, errorCode };
}
