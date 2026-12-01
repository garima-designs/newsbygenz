import { describe, expect, it } from "vitest";
import { mapOpenWeatherIcon } from "@/features/weather/weatherIcons";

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

  it("maps cloud, rain, thunderstorm, snow, and mist codes", () => {
    expect(mapOpenWeatherIcon("03d")).toBe("cloudy");
    expect(mapOpenWeatherIcon("04n")).toBe("cloudy");
    expect(mapOpenWeatherIcon("09d")).toBe("rain");
    expect(mapOpenWeatherIcon("10n")).toBe("rain");
    expect(mapOpenWeatherIcon("11d")).toBe("thunderstorm");
    expect(mapOpenWeatherIcon("13d")).toBe("snow");
    expect(mapOpenWeatherIcon("50d")).toBe("mist");
  });

  it("falls back safely for unknown codes", () => {
    expect(mapOpenWeatherIcon("99d")).toBe("partly-cloudy-day");
    expect(mapOpenWeatherIcon("99n")).toBe("partly-cloudy-night");
  });
});
