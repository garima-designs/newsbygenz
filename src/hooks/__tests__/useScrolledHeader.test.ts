import { describe, expect, it } from "vitest";
import { computeNextScrolledState } from "../useScrolledHeader";

describe("useScrolledHeader hysteresis logic", () => {
  it("enters scrolled state only when crossing above enter threshold (> 24px)", () => {
    expect(computeNextScrolledState(false, 0)).toBe(false);
    expect(computeNextScrolledState(false, 8)).toBe(false);
    expect(computeNextScrolledState(false, 24)).toBe(false);
    expect(computeNextScrolledState(false, 25)).toBe(true);
  });

  it("holds scrolled state across hysteresis band [8..24] and leaves below leave threshold (< 8px)", () => {
    expect(computeNextScrolledState(true, 30)).toBe(true);
    expect(computeNextScrolledState(true, 16)).toBe(true);
    expect(computeNextScrolledState(true, 8)).toBe(true);
    expect(computeNextScrolledState(true, 7)).toBe(false);
    expect(computeNextScrolledState(true, 5)).toBe(false);
    expect(computeNextScrolledState(true, 0)).toBe(false);
  });
});
