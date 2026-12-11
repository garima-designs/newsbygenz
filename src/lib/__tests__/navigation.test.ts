import { describe, expect, it } from "vitest";
import { getPrimaryNavItems, isNavItemActive } from "@/lib/navigation";

describe("primary navigation config and active state", () => {
  it("places Home first before all category routes", () => {
    const enItems = getPrimaryNavItems("Home");
    expect(enItems[0]).toEqual({
      id: "home",
      href: "/",
      label: "Home",
      isHome: true,
    });
    expect(enItems).toHaveLength(8);
    expect(enItems[1]?.href).toBe("/politiq");
    expect(enItems.find((item) => item.id === "genz")?.label).toBe("Social Circuit");
    expect(enItems.find((item) => item.id === "samajik-vibe")?.label).toBe("Samaj Central");
    expect(enItems.find((item) => item.id === "virasaat")?.label).toBe("The Desi Archive");

    const hiItems = getPrimaryNavItems("होम", { "sports-zila": "स्पोर्ट्स ज़िला" });
    expect(hiItems[0]?.label).toBe("होम");
    expect(hiItems.at(-1)?.label).toBe("स्पोर्ट्स ज़िला");

    const customOrdered = getPrimaryNavItems("Home", { hustle: "Hustle", politiq: "PolitiQ" }, [
      { slug: "hustle", label: "Hustle", showInNav: true },
      { slug: "genz", label: "Social Circuit", showInNav: false },
      { slug: "politiq", label: "PolitiQ", showInNav: true },
    ]);
    expect(customOrdered.map((i) => i.id)).toEqual(["home", "hustle", "politiq"]);
  });

  it("matches exact '/' for Home and prefix matches for categories", () => {
    expect(isNavItemActive("/", "/")).toBe(true);
    expect(isNavItemActive("/politiq", "/")).toBe(false);
    expect(isNavItemActive("/search", "/")).toBe(false);

    expect(isNavItemActive("/politiq", "/politiq")).toBe(true);
    expect(isNavItemActive("/politiq/parliament", "/politiq")).toBe(true);
    expect(isNavItemActive("/genz", "/politiq")).toBe(false);
  });
});
