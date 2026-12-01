import { describe, expect, it } from "vitest";
import {
  computeWeatherPopoverPosition,
  POPOVER_WIDTH,
} from "@/features/weather/weatherPopover.utils";

describe("computeWeatherPopoverPosition", () => {
  it("returns centered mobile modal mode under 768px", () => {
    const pos = computeWeatherPopoverPosition(
      { top: 70, left: 260, right: 374, bottom: 98 },
      { width: 390, height: 844 }
    );
    expect(pos.isMobileModal).toBe(true);
  });

  it("anchors below-left on desktop 1440px when plenty of space exists", () => {
    const pos = computeWeatherPopoverPosition(
      { top: 18, left: 160, right: 290, bottom: 50 },
      { width: 1440, height: 900 }
    );
    expect(pos).toEqual({
      isMobileModal: false,
      top: 58,
      left: 160,
    });
  });

  it("flips horizontal alignment if near the right edge and flips above near bottom", () => {
    const nearRightBottom = computeWeatherPopoverPosition(
      { top: 820, left: 1260, right: 1410, bottom: 850 },
      { width: 1440, height: 900 },
      POPOVER_WIDTH,
      200
    );
    expect(nearRightBottom.isMobileModal).toBe(false);
    expect(nearRightBottom.left).toBe(1410 - POPOVER_WIDTH);
    expect(nearRightBottom.top).toBe(820 - 200 - 8);
  });
});
