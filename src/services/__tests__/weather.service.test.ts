import { describe, expect, it, vi } from "vitest";
import {
  OpenMeteoProvider,
  OpenWeatherProvider,
  resolveLocationFromRequest,
  resolveWeatherForRequest,
  roundCoordinate,
  validateCoordinates,
  WeatherServiceError,
  type IpGeoProvider,
  type WeatherProvider,
} from "@/services/weather.service";

describe("coordinate validation & rounding", () => {
  it("rounds coordinates to 2 decimal places", () => {
    expect(roundCoordinate(30.7046)).toBe(30.7);
    expect(roundCoordinate(76.7179)).toBe(76.72);
    expect(roundCoordinate(28.567)).toBe(28.57);
  });

  it("allows empty query params to fall back cleanly", () => {
    expect(validateCoordinates(null, null)).toEqual({ ok: true });
    expect(validateCoordinates("", " ")).toEqual({ ok: true });
  });

  it("rejects partial, non-numeric, or out-of-range coordinates", () => {
    expect(validateCoordinates("28.57", null).ok).toBe(false);
    expect(validateCoordinates(null, "77.32").ok).toBe(false);
    expect(validateCoordinates("abc", "77.32").ok).toBe(false);
    expect(validateCoordinates("95", "77.32").ok).toBe(false);
    expect(validateCoordinates("28.57", "-181").ok).toBe(false);
    expect(validateCoordinates("Infinity", "77.32").ok).toBe(false);
  });

  it("returns rounded valid coordinates", () => {
    expect(validateCoordinates("30.7046", "76.7179")).toEqual({
      ok: true,
      coords: { lat: 30.7, lon: 76.72 },
    });
  });
});

describe("location fallback order", () => {
  const mockIpProvider: IpGeoProvider = {
    lookup: vi.fn(async () => ({ lat: 28.57, lon: 77.32, city: "Noida" })),
  };

  it("prioritizes browser coordinates over headers and defaults", async () => {
    const headers = new Headers({
      "x-vercel-ip-latitude": "28.61",
      "x-vercel-ip-longitude": "77.21",
      "x-vercel-ip-city": "New Delhi",
    });

    const loc = await resolveLocationFromRequest({
      coords: { lat: 28.574, lon: 77.321 },
      headers,
      ipGeoProvider: mockIpProvider,
    });

    expect(loc).toEqual({
      lat: 28.57,
      lon: 77.32,
      fallbackCity: "Mohali",
      source: "browser",
    });
  });

  it("falls back to hosting geo headers when browser coords are omitted", async () => {
    const headers = new Headers({
      "x-vercel-ip-latitude": "28.6139",
      "x-vercel-ip-longitude": "77.2090",
      "x-vercel-ip-city": "New Delhi",
    });

    const loc = await resolveLocationFromRequest({
      headers,
      ipGeoProvider: mockIpProvider,
    });

    expect(loc).toEqual({
      lat: 28.61,
      lon: 77.21,
      fallbackCity: "New Delhi",
      source: "ip",
    });
  });

  it("falls back to IpGeoProvider on x-forwarded-for when hosting headers are absent", async () => {
    const headers = new Headers({
      "x-forwarded-for": "103.55.10.20, 10.0.0.1",
    });

    const loc = await resolveLocationFromRequest({
      headers,
      ipGeoProvider: mockIpProvider,
    });

    expect(loc).toEqual({
      lat: 28.57,
      lon: 77.32,
      fallbackCity: "Noida",
      source: "ip",
    });
  });

  it("falls back to Mohali defaults when no browser coords or IP geo match exist", async () => {
    const failingIpProvider: IpGeoProvider = {
      lookup: vi.fn(async () => null),
    };

    const loc = await resolveLocationFromRequest({
      headers: new Headers(),
      ipGeoProvider: failingIpProvider,
    });

    expect(loc).toEqual({
      lat: 30.7046,
      lon: 76.7179,
      fallbackCity: "Mohali",
      source: "default",
    });
  });
});

describe("OpenWeatherProvider (mocked fetch)", () => {
  it("throws WEATHER_KEY_MISSING when no API key is configured", async () => {
    const provider = new OpenWeatherProvider("");
    await expect(provider.getCurrent(30.7, 76.72)).rejects.toMatchObject({
      code: "WEATHER_KEY_MISSING",
      statusCode: 503,
    });
  });

  it("throws WEATHER_KEY_INVALID on HTTP 401 from OpenWeatherMap", async () => {
    const mockFetch = vi.fn(async () => new Response("Unauthorized", { status: 401 }));
    const provider = new OpenWeatherProvider("test-key", mockFetch);

    await expect(provider.getCurrent(30.7, 76.72)).rejects.toBeInstanceOf(WeatherServiceError);
    await expect(provider.getCurrent(30.7, 76.72)).rejects.toMatchObject({
      code: "WEATHER_KEY_INVALID",
    });
  });

  it("normalizes current weather + reverse geocoding city name", async () => {
    const mockFetch = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/data/2.5/weather")) {
        return new Response(
          JSON.stringify({
            name: "Sector 62",
            weather: [{ id: 721, main: "Haze", description: "haze", icon: "50d" }],
            main: { temp: 24.4, feels_like: 25.1, humidity: 58 },
            wind: { speed: 3.5 },
            sys: { country: "IN", sunrise: 100, sunset: 500 },
            dt: 300,
          }),
          { status: 200 }
        );
      }

      return new Response(
        JSON.stringify([{ name: "Noida", state: "Uttar Pradesh", country: "IN" }]),
        { status: 200 }
      );
    });

    const provider = new OpenWeatherProvider("test-key", mockFetch);
    const result = await resolveWeatherForRequest({
      coords: { lat: 28.574, lon: 77.321 },
      weatherProvider: provider,
    });

    expect(result).toEqual({
      source: "browser",
      provider: "openweather",
      data: {
        tempC: 24,
        feelsLikeC: 25,
        conditionKey: "haze",
        condition: "Haze",
        description: "haze",
        iconCode: "50d",
        isDay: true,
        humidity: 58,
        windKph: 13,
        city: "Noida",
        state: "Uttar Pradesh",
        country: "IN",
        provider: "openweather",
      },
    });
  });

  it("delegates cleanly through any WeatherProvider implementation", async () => {
    const customProvider: WeatherProvider = {
      getCurrent: async () => ({
        tempC: 22,
        feelsLikeC: 22,
        condition: "Clear",
        description: "clear sky",
        iconCode: "01n",
        isDay: false,
        city: "Mohali",
      }),
    };

    const result = await resolveWeatherForRequest({ weatherProvider: customProvider });
    expect(result.source).toBe("default");
    expect(result.data.city).toBe("Mohali");
    expect(result.data.isDay).toBe(false);
  });

  it("falls back automatically to OpenMeteoProvider when OpenWeather fails", async () => {
    const mockOwmFetch = vi.fn(async () => new Response("Unauthorized", { status: 401 }));
    const mockMeteoFetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            current: {
              temperature_2m: 26.4,
              apparent_temperature: 27.9,
              relative_humidity_2m: 62,
              weather_code: 2,
              is_day: 1,
              precipitation: 0,
              wind_speed_10m: 14.2,
            },
          }),
          { status: 200 }
        )
    );

    const result = await resolveWeatherForRequest({
      coords: { lat: 30.7, lon: 76.72 },
      weatherProvider: new OpenWeatherProvider("bad-key", mockOwmFetch),
      fallbackWeatherProvider: new OpenMeteoProvider(mockMeteoFetch),
    });

    expect(result.provider).toBe("open-meteo");
    expect(result.data).toMatchObject({
      tempC: 26,
      feelsLikeC: 28,
      conditionKey: "partly-cloudy",
      iconCode: "02d",
      humidity: 62,
      windKph: 14,
      city: "Your area",
      provider: "open-meteo",
    });

    // Keeps Mohali default city when visitor coordinates omit browser/IP headers
    const defaultResult = await resolveWeatherForRequest({
      weatherProvider: new OpenWeatherProvider("", mockOwmFetch),
      fallbackWeatherProvider: new OpenMeteoProvider(mockMeteoFetch),
    });
    expect(defaultResult.provider).toBe("open-meteo");
    expect(defaultResult.source).toBe("default");
    expect(defaultResult.data.city).toBe("Mohali");
  });
});
