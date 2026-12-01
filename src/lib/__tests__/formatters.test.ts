import { describe, expect, it } from "vitest";
import { formatPublishedDate, formatReadTime, splitTitleForHighlight } from "@/lib/formatters";

describe("formatReadTime", () => {
  it("formats positive minutes as uppercase MIN READ", () => {
    expect(formatReadTime(10)).toBe("10 MIN READ");
    expect(formatReadTime(5.6)).toBe("6 MIN READ");
  });

  it("clamps values below 1 to 1 MIN READ", () => {
    expect(formatReadTime(0)).toBe("1 MIN READ");
    expect(formatReadTime(-3)).toBe("1 MIN READ");
  });
});

describe("formatPublishedDate", () => {
  it("formats ISO datetime in en-IN Asia/Kolkata", () => {
    expect(formatPublishedDate("2026-11-30T08:30:00+05:30")).toBe("30 Nov 2026");
  });

  it("returns empty string for invalid dates", () => {
    expect(formatPublishedDate("not-a-date")).toBe("");
  });
});

describe("splitTitleForHighlight", () => {
  it("returns full title unhighlighted when highlight is omitted or blank", () => {
    expect(splitTitleForHighlight("Youth Push for Strong Privacy Law")).toEqual([
      { text: "Youth Push for Strong Privacy Law", isHighlight: false },
    ]);
    expect(splitTitleForHighlight("Youth Push for Strong Privacy Law", "   ")).toEqual([
      { text: "Youth Push for Strong Privacy Law", isHighlight: false },
    ]);
  });

  it("matches case-insensitively while preserving original title casing", () => {
    expect(splitTitleForHighlight("The Response Has Been Huge Says Jenna", "HUGE")).toEqual([
      { text: "The Response Has Been ", isHighlight: false },
      { text: "Huge", isHighlight: true },
      { text: " Says Jenna", isHighlight: false },
    ]);
  });

  it("handles highlight at the start or end without empty segments", () => {
    expect(splitTitleForHighlight("Privacy Matters Now", "privacy")).toEqual([
      { text: "Privacy", isHighlight: true },
      { text: " Matters Now", isHighlight: false },
    ]);

    expect(splitTitleForHighlight("India Clinch Thrilling Win", "win")).toEqual([
      { text: "India Clinch Thrilling ", isHighlight: false },
      { text: "Win", isHighlight: true },
    ]);
  });

  it("returns unhighlighted title when highlight is not found", () => {
    expect(splitTitleForHighlight("India Clinch Thrilling Win", "missing")).toEqual([
      { text: "India Clinch Thrilling Win", isHighlight: false },
    ]);
  });

  it("returns empty array when title is empty", () => {
    expect(splitTitleForHighlight("", "huge")).toEqual([]);
  });
});
