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
    expect(enItems.find((item) => item.id === "social-samaaj")?.label).toBe("Social Samaaj");
    expect(enItems.find((item) => item.id === "private-patrachaar")?.label).toBe(
      "Private Patrachaar"
    );
    expect(enItems.find((item) => item.id === "desi-archive")?.label).toBe("Desi Archive");
    expect(enItems.find((item) => item.id === "entertainment-zila")?.label).toBe(
      "Entertainment Zila"
    );
    expect(enItems.find((item) => item.id === "genz-awaaz")?.label).toBe("GenZ Awaaz");
    expect(enItems.find((item) => item.id === "geo-tea")?.label).toBe("Geo Tea");

    const hiItems = getPrimaryNavItems("होम", { "geo-tea": "जियो टी" });
    expect(hiItems[0]?.label).toBe("होम");
    expect(hiItems.at(-1)?.label).toBe("जियो टी");

    const customOrdered = getPrimaryNavItems("Home", { "geo-tea": "Geo Tea", politiq: "PolitiQ" }, [
      { slug: "geo-tea", label: "Geo Tea", showInNav: true },
      { slug: "desi-archive", label: "Desi Archive", showInNav: false },
      { slug: "politiq", label: "PolitiQ", showInNav: true },
    ]);
    expect(customOrdered.map((i) => i.id)).toEqual(["home", "geo-tea", "politiq"]);
  });

  it("matches exact '/' for Home and prefix matches for categories", () => {
    expect(isNavItemActive("/", "/")).toBe(true);
    expect(isNavItemActive("/politiq", "/")).toBe(false);
    expect(isNavItemActive("/search", "/")).toBe(false);

    expect(isNavItemActive("/politiq", "/politiq")).toBe(true);
    expect(isNavItemActive("/politiq/parliament", "/politiq")).toBe(true);
    expect(isNavItemActive("/category/politiq", "/politiq")).toBe(true);
    expect(isNavItemActive("/article/some-story", "/politiq", "politiq")).toBe(true);
    expect(isNavItemActive("/social-samaaj", "/politiq")).toBe(false);
  });
});
