import { describe, expect, it } from "vitest";
import { HOME_SECTIONS } from "@/features/home/sections.config";

describe("HOME_SECTIONS config", () => {
  it("defines the exact homepage section sequence and anchor IDs", () => {
    expect(HOME_SECTIONS.map((section) => section.id)).toEqual([
      "hero",
      "shows",
      "latest",
      "politiq",
      "social-samaaj",
      "originals",
      "private-patrachaar",
      "desi-archive",
      "entertainment-zila",
      "genz-awaaz",
      "geo-tea",
    ]);
  });

  it("alternates base and elevated background tones after hero", () => {
    const belowHero = HOME_SECTIONS.filter((section) => section.type !== "hero");
    for (let i = 1; i < belowHero.length; i++) {
      expect(belowHero[i].tone).not.toBe(belowHero[i - 1].tone);
    }
  });
});
