import { describe, expect, it } from "vitest";
import { withDefaultDisplay } from "@/lib/utils";

describe("withDefaultDisplay", () => {
  it("prepends default display when no base display override is present", () => {
    expect(withDefaultDisplay("inline-flex", "h-10 px-4")).toBe("inline-flex h-10 px-4");
    expect(withDefaultDisplay("inline-flex", "xl:hidden")).toBe("inline-flex xl:hidden");
    expect(withDefaultDisplay("inline-flex")).toBe("inline-flex");
  });

  it("omits default display when className includes an unprefixed display token", () => {
    expect(withDefaultDisplay("inline-flex", "hidden md:inline-flex")).toBe(
      "hidden md:inline-flex"
    );
    expect(withDefaultDisplay("inline-block", "hidden md:inline-block")).toBe(
      "hidden md:inline-block"
    );
    expect(withDefaultDisplay("inline-flex", "flex w-full")).toBe("flex w-full");
  });
});
