import { describe, expect, it } from "vitest";
import {
  mapOpenWeatherConditionId,
  mapOpenWeatherIcon,
  mapWmoWeatherCode,
} from "@/features/weather/weatherIcons";

describe("mapOpenWeatherIcon", () => {
  it("maps day and night clear sky codes", () => {
    expect(mapOpenWeatherIcon("01d")).toBe("clear-day");
    expect(mapOpenWeatherIcon("01n")).toBe("clear-night");
  });

  it("maps partly cloudy codes with day/night awareness", () => {
    expect(mapOpenWeatherIcon("02d")).toBe("partly-cloudy-day");
    expect(mapOpenWeatherIcon("02n")).toBe("partly-cloudy-night");
    expect(mapOpenWeatherIcon("02d", false)).toBe("partly-cloudy-night");
  });

  it("maps cloud, drizzle, rain, heavy-rain, thunderstorm, snow, and fog/mist codes", () => {
    expect(mapOpenWeatherIcon("03d")).toBe("cloudy");
    expect(mapOpenWeatherIcon("04n")).toBe("cloudy");
    expect(mapOpenWeatherIcon("09d")).toBe("drizzle");
    expect(mapOpenWeatherIcon("10n")).toBe("rain");
    expect(mapOpenWeatherIcon("11d")).toBe("thunderstorm");
    expect(mapOpenWeatherIcon("13d")).toBe("snow");
    expect(mapOpenWeatherIcon("50d")).toBe("fog");
    expect(mapOpenWeatherIcon("10d", true, "heavy-rain")).toBe("heavy-rain");
    expect(mapOpenWeatherIcon("50d", true, "haze")).toBe("fog");
  });

  it("falls back safely for unknown codes", () => {
    expect(mapOpenWeatherIcon("99d")).toBe("partly-cloudy-day");
    expect(mapOpenWeatherIcon("99n")).toBe("partly-cloudy-night");
  });
});

describe("mapOpenWeatherConditionId", () => {
  it("maps OpenWeather numeric IDs to our canonical condition set", () => {
    expect(mapOpenWeatherConditionId(800, true).conditionKey).toBe("clear");
    expect(mapOpenWeatherConditionId(801, false).conditionKey).toBe("partly-cloudy");
    expect(mapOpenWeatherConditionId(804, true).conditionKey).toBe("cloudy");
    expect(mapOpenWeatherConditionId(721, true).conditionKey).toBe("haze");
    expect(mapOpenWeatherConditionId(741, true).conditionKey).toBe("fog");
    expect(mapOpenWeatherConditionId(701, true).conditionKey).toBe("mist");
    expect(mapOpenWeatherConditionId(300, true).conditionKey).toBe("drizzle");
    expect(mapOpenWeatherConditionId(500, true).conditionKey).toBe("rain");
    expect(mapOpenWeatherConditionId(502, true).conditionKey).toBe("heavy-rain");
    expect(mapOpenWeatherConditionId(601, true).conditionKey).toBe("snow");
    expect(mapOpenWeatherConditionId(202, true).conditionKey).toBe("thunderstorm");
  });
});

describe("mapWmoWeatherCode", () => {
  it("maps WMO codes and precipitation intensity to canonical conditions", () => {
    expect(mapWmoWeatherCode(0, true)).toMatchObject({
      conditionKey: "clear",
      iconCode: "01d",
    });
    expect(mapWmoWeatherCode(2, false)).toMatchObject({
      conditionKey: "partly-cloudy",
      iconCode: "02n",
    });
    expect(mapWmoWeatherCode(3, true).conditionKey).toBe("cloudy");
    expect(mapWmoWeatherCode(45, true).conditionKey).toBe("fog");
    expect(mapWmoWeatherCode(53, true).conditionKey).toBe("drizzle");
    expect(mapWmoWeatherCode(61, true, 1.2).conditionKey).toBe("rain");
    expect(mapWmoWeatherCode(63, true, 8.5).conditionKey).toBe("heavy-rain");
    expect(mapWmoWeatherCode(82, true).conditionKey).toBe("heavy-rain");
    expect(mapWmoWeatherCode(73, true).conditionKey).toBe("snow");
    expect(mapWmoWeatherCode(95, true)).toMatchObject({
      conditionKey: "thunderstorm",
      iconCode: "11d",
    });
  });
});
