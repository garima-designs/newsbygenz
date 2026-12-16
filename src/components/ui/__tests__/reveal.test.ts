import fs from "node:fs";
import path from "node:path";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Reveal, RevealGroup } from "@/components/ui/Reveal";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { prefersReducedMotion } from "@/hooks/useReveal";

describe("Reveal & reduced-motion guarantees", () => {
  it("treats non-DOM/SSR environments as reduced-motion safe so content is never stuck hidden", () => {
    expect(prefersReducedMotion()).toBe(true);

    const html = renderToStaticMarkup(
      createElement(
        "div",
        null,
        createElement(
          Reveal,
          { variant: "fade-up", immediate: true } as ComponentProps<typeof Reveal>,
          createElement("p", null, "Immediate visible copy")
        ),
        createElement(
          RevealGroup,
          { staggerMs: 70 } as ComponentProps<typeof RevealGroup>,
          createElement("span", null, "Child 1"),
          createElement("span", null, "Child 2")
        ),
        createElement(SectionHeader, {
          title: "Latest News",
          subtitle: "Editorial coverage",
          headingId: "latest-heading",
        })
      )
    );

    expect(html).toContain("Immediate visible copy");
    expect(html).toContain("Child 1");
    expect(html).toContain("Child 2");
    expect(html).toContain("Latest News");
    expect(html).toContain('data-revealed="true"');
    expect(html).not.toContain("opacity:0");
  });

  it("ensures core brand assets exist and public/mock demo assets are completely removed", () => {
    const publicDir = path.join(process.cwd(), "public");
    expect(fs.existsSync(path.join(publicDir, "brand", "khabar-by-genz-logo.png"))).toBe(true);
    expect(fs.existsSync(path.join(publicDir, "brand", "logo-app-icon.png"))).toBe(true);
    expect(fs.existsSync(path.join(publicDir, "mock"))).toBe(false);
  });
});
