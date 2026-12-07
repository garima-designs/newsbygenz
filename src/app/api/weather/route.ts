import { NextRequest, NextResponse } from "next/server";
import { getCachedSiteSettings } from "@/services/cachedContent";
import {
  getDefaultWeatherLocation,
  resolveWeatherForRequest,
  validateCoordinates,
  WeatherServiceError,
} from "@/services/weather.service";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const validation = validateCoordinates(searchParams.get("lat"), searchParams.get("lon"));

  if (!validation.ok) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_COORDINATES",
          message: validation.message,
        },
      },
      { status: 400 }
    );
  }

  const fallbackDefault = getDefaultWeatherLocation();
  const siteSettings = await getCachedSiteSettings().catch(() => null);
  const defaultLocation =
    siteSettings?.defaultWeatherCity?.trim() &&
    typeof siteSettings.defaultWeatherLat === "number" &&
    typeof siteSettings.defaultWeatherLon === "number"
      ? {
          city: siteSettings.defaultWeatherCity.trim(),
          lat: siteSettings.defaultWeatherLat,
          lon: siteSettings.defaultWeatherLon,
        }
      : fallbackDefault;

  try {
    const result = await resolveWeatherForRequest({
      coords: validation.coords,
      headers: request.headers,
      defaultLocation,
    });

    const headers: HeadersInit = validation.coords
      ? {
          "Cache-Control": "public, s-maxage=600, stale-while-revalidate=300",
        }
      : {
          "Cache-Control": "private, no-store",
        };

    return NextResponse.json(result, { status: 200, headers });
  } catch (error) {
    if (error instanceof WeatherServiceError) {
      return NextResponse.json(
        {
          error: {
            code: error.code,
            message: error.message,
          },
          fallback: {
            city: defaultLocation.city,
          },
        },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      {
        error: {
          code: "WEATHER_UPSTREAM_ERROR",
          message: "Unable to load weather information.",
        },
        fallback: {
          city: defaultLocation.city,
        },
      },
      { status: 500 }
    );
  }
}
