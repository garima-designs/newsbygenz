import { istDateTimeToUtcIso, utcToIstDateAndTime } from "@/lib/editorial";
import { describe, expect, it } from "vitest";
import { formatPublishedDate, formatReadTime, splitTitleForHighlight } from "@/lib/formatters";
import { formatHeaderDate } from "@/lib/utils";

describe("formatReadTime", () => {
  it("formats positive minutes as uppercase MIN READ in English and localized Hindi", () => {
    expect(formatReadTime(10)).toBe("10 MIN READ");
    expect(formatReadTime(5.6, "en")).toBe("6 MIN READ");
    expect(formatReadTime(5, "hi")).toBe("5 मिनट पढ़ें");
  });

  it("clamps values below 1 to 1 MIN READ", () => {
    expect(formatReadTime(0)).toBe("1 MIN READ");
    expect(formatReadTime(-3)).toBe("1 MIN READ");
  });
});

describe("formatPublishedDate & formatHeaderDate per locale", () => {
  it("formats ISO datetime in en-IN and hi-IN Asia/Kolkata", () => {
    expect(formatPublishedDate("2026-11-30T08:30:00+05:30", "en")).toBe("30 Nov 2026");
    const hiDate = formatPublishedDate("2026-11-30T08:30:00+05:30", "hi");
    expect(hiDate).toContain("30");
    expect(hiDate).toContain("2026");

    const sampleDate = new Date("2026-11-30T08:30:00+05:30");
    expect(formatHeaderDate(sampleDate, "en")).toBe("Mon, Nov 30");
    const hiHeader = formatHeaderDate(sampleDate, "hi");
    expect(hiHeader).toContain("30");
    expect(hiHeader).not.toBe("Mon, Nov 30");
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

describe("IST (Asia/Kolkata) scheduling conversion helpers", () => {
  it("converts between UTC ISO strings and deterministic Asia/Kolkata IST inputs", () => {
    // 2026-12-10 09:30 IST === 2026-12-10 04:00:00.000 UTC
    const utcIso = istDateTimeToUtcIso("2026-12-10", "09:30");
    expect(utcIso).toBe("2026-12-10T04:00:00.000Z");

    const back = utcToIstDateAndTime(utcIso);
    expect(back).toEqual({
      date: "2026-12-10",
      time: "09:30",
      combined: "2026-12-10T09:30",
    });
  });
});
