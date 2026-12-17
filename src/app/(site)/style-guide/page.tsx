import type { Metadata } from "next";
import { Logo, type LogoVariant } from "@/components/brand/Logo";
import { MotionShowcase } from "./MotionShowcase";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { TokenValue } from "./TokenValue";

export const metadata: Metadata = {
  title: "Style Guide",
  description:
    "Temporary design token, typography, and brand component preview for Khabar By GenZ.",
  robots: {
    index: false,
    follow: false,
  },
};

interface ColorSwatch {
  name: string;
  cssVar: string;
  bgClass: string;
  note: string;
  isGlass?: boolean;
  isSurfaceElevated?: boolean;
}

const BRAND_SWATCHES: readonly ColorSwatch[] = [
  {
    name: "Brand Blue",
    cssVar: "--brand-blue",
    bgClass: "bg-brand-blue",
    note: "Primary active & trust",
  },
  {
    name: "Brand Red",
    cssVar: "--brand-red",
    bgClass: "bg-brand-red",
    note: "Urgency, CTA & highlights",
  },
  {
    name: "Brand Yellow",
    cssVar: "--brand-yellow",
    bgClass: "bg-brand-yellow",
    note: "Editorial accent",
  },
  {
    name: "Brand White",
    cssVar: "--brand-white",
    bgClass: "bg-brand-white",
    note: "Pure light / pill base",
  },
];

const SURFACE_SWATCHES: readonly ColorSwatch[] = [
  { name: "Background", cssVar: "--bg", bgClass: "bg-bg", note: "Page canvas" },
  {
    name: "BG Elevated",
    cssVar: "--bg-elevated",
    bgClass: "bg-bg-elevated",
    note: "Raised containers",
    isSurfaceElevated: true,
  },
  {
    name: "Surface",
    cssVar: "--surface",
    bgClass: "bg-surface",
    note: "Cards & panels",
    isSurfaceElevated: true,
  },
  {
    name: "Surface Glass",
    cssVar: "--surface-glass",
    bgClass: "bg-surface-glass backdrop-blur-glass",
    note: "Frosted nav & cards",
    isGlass: true,
  },
  {
    name: "Glass Strong",
    cssVar: "--surface-glass-strong",
    bgClass: "bg-surface-glass-strong backdrop-blur-glass",
    note: "Menus & popovers",
    isGlass: true,
  },
];

const TEXT_LINE_SWATCHES: readonly ColorSwatch[] = [
  { name: "Text Primary", cssVar: "--text", bgClass: "bg-text", note: "Headlines & copy" },
  { name: "Text Muted", cssVar: "--text-muted", bgClass: "bg-muted", note: "Meta & secondary" },
  {
    name: "Border",
    cssVar: "--border",
    bgClass: "bg-border",
    note: "Subtle hairlines",
    isGlass: true,
  },
  {
    name: "Border Strong",
    cssVar: "--border-strong",
    bgClass: "bg-border-strong",
    note: "Interactive edges",
    isGlass: true,
  },
  { name: "Focus Ring", cssVar: "--ring", bgClass: "bg-ring", note: "WCAG keyboard focus" },
];

const LOGO_VARIANTS: ReadonlyArray<{ variant: LogoVariant; label: string; width: number }> = [
  { variant: "horizontal", label: "Horizontal Lockup", width: 196 },
  { variant: "primary", label: "Primary Stacked", width: 156 },
  { variant: "app-icon", label: "App / Social Icon", width: 72 },
  { variant: "mic", label: "Mic Brand Mark", width: 64 },
  { variant: "khabar", label: "Khabar Mark", width: 124 },
  { variant: "wordmark", label: "GenZ Wordmark", width: 144 },
];

function SwatchPreview({ swatch }: { swatch: ColorSwatch }) {
  if (swatch.isGlass) {
    return (
      <div className="bg-checker-backdrop relative flex h-24 w-full items-center justify-center overflow-hidden border-b border-border p-3">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-brand-blue/50 via-brand-red/40 to-brand-yellow/45"
        />
        <div
          className={`relative z-10 flex h-full w-full items-center justify-center rounded-thumb border border-border-strong shadow-glass ${swatch.bgClass}`}
        >
          <span className="text-meta rounded-pill bg-surface-glass-strong px-2.5 py-0.5 text-text">
            Translucent
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-checker-backdrop flex h-24 w-full items-center justify-center border-b border-border p-3">
      <div
        className={`h-full w-full rounded-thumb border ${
          swatch.isSurfaceElevated ? "border-border-strong shadow-card" : "border-border-strong"
        } ${swatch.bgClass}`}
      />
    </div>
  );
}

function SwatchGrid({ title, swatches }: { title: string; swatches: readonly ColorSwatch[] }) {
  return (
    <div className="space-y-3">
      <h3 className="text-card-title text-text">{title}</h3>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
        {swatches.map((swatch) => (
          <div
            key={swatch.cssVar}
            className="overflow-hidden rounded-card-sm border border-border-strong bg-surface shadow-card"
          >
            <SwatchPreview swatch={swatch} />
            <div className="space-y-1 p-3">
              <p className="text-sm font-semibold text-text">{swatch.name}</p>
              <p className="font-mono text-xs text-muted">{swatch.cssVar}</p>
              <TokenValue cssVar={swatch.cssVar} />
              <p className="text-xs text-muted">{swatch.note}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function StyleGuidePage() {
  return (
    <div className="mx-auto max-w-[1280px] space-y-14 px-6 py-10">
      {/* Temporary route notice + header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div className="space-y-2">
          <span className="text-meta inline-flex items-center rounded-pill bg-brand-yellow px-3 py-1 text-text dark:text-bg">
            Temporary Route — Remove or Hide Before Production
          </span>
          <h1 className="text-section-title text-text">Khabar By GenZ — Style Guide</h1>
          <p className="text-body text-muted">
            Verification surface for semantic tokens, typography scale, theme switching, and logo
            legibility.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-meta text-muted">Theme</span>
          <ThemeToggle />
        </div>
      </header>

      {/* 1. Color Tokens */}
      <section className="space-y-8">
        <div>
          <h2 className="text-section-title text-text">Color Tokens</h2>
          <div className="mt-1.5 h-1 w-14 bg-brand-red" />
        </div>

        <SwatchGrid title="Brand Palette (Invariant)" swatches={BRAND_SWATCHES} />

        {/* Active theme surfaces */}
        <SwatchGrid title="Theme Surfaces (Active Theme)" swatches={SURFACE_SWATCHES} />

        {/* Explicit Dark Navy Surface Preview so both themes are verifiable at once */}
        <div className="dark rounded-card border border-border-strong bg-bg p-6 text-text shadow-glass">
          <SwatchGrid
            title="Dark Mode Surfaces (Forced .dark Preview)"
            swatches={SURFACE_SWATCHES}
          />
        </div>

        <SwatchGrid title="Text, Borders & Focus" swatches={TEXT_LINE_SWATCHES} />
      </section>

      {/* 2. Typography Scale */}
      <section className="space-y-6">
        <div>
          <h2 className="text-section-title text-text">Typography Specimens</h2>
          <div className="mt-1.5 h-1 w-14 bg-brand-red" />
        </div>

        <div className="space-y-6 rounded-card border border-border bg-surface p-6 shadow-card">
          <div className="space-y-1 border-b border-border pb-5">
            <span className="text-meta text-muted">.text-hero · Anton (--font-display)</span>
            <p className="text-hero text-text">
              The response has been <span className="text-brand-red italic">huge</span> says Jenna.
            </p>
          </div>

          <div className="space-y-1 border-b border-border pb-5">
            <span className="text-meta text-muted">
              .font-display-alt · Bebas Neue (--font-display-alt)
            </span>
            <p className="font-display-alt text-4xl tracking-wide text-text uppercase">
              Breaking News · Bold. Honest. Unapologetically GenZ.
            </p>
          </div>

          <div className="space-y-1 border-b border-border pb-5">
            <span className="text-meta text-muted">.text-section-title · Anton</span>
            <p className="text-section-title text-text">Latest News · PoliticQ · SHOWS</p>
          </div>

          <div className="space-y-1 border-b border-border pb-5">
            <span className="text-meta text-muted">.text-card-title-lg · League Spartan 700</span>
            <p className="text-card-title-lg text-text">
              India&apos;s Youth Coalition Pushes for Transparent Digital Policy Reform
            </p>
          </div>

          <div className="space-y-1 border-b border-border pb-5">
            <span className="text-meta text-muted">.text-card-title · League Spartan 700</span>
            <p className="text-card-title text-text">
              Indian Startups Raise Record $3.2B in 2026 as AI Leads the Surge
            </p>
          </div>

          <div className="space-y-1 border-b border-border pb-5">
            <span className="text-meta text-muted">.text-body · DM Sans 400</span>
            <p className="text-body max-w-2xl text-muted">
              Built for youth audiences, Khabar By GenZ blends journalistic credibility with
              cultural energy — fearless, fast, and clear across every screen size.
            </p>
          </div>

          <div className="space-y-1">
            <span className="text-meta text-muted">.text-meta · DM Sans 600 Uppercase</span>
            <p className="text-meta text-muted">8 MIN READ · BY AANYA SHARMA · MOHALI</p>
          </div>
        </div>
      </section>

      {/* 3. Logo Variants on Both Light & Dark Surfaces */}
      <section className="space-y-6">
        <div>
          <h2 className="text-section-title text-text">Logo Variants & Dark-Mode Legibility</h2>
          <div className="mt-1.5 h-1 w-14 bg-brand-red" />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Active theme surface preview */}
          <div className="space-y-4 rounded-card border border-border bg-surface p-6 shadow-card">
            <div className="flex items-center justify-between">
              <h3 className="text-card-title-lg text-text">Theme-Reactive Preview</h3>
              <span className="text-meta text-muted">Follows Active Theme</span>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {LOGO_VARIANTS.map((item) => (
                <div
                  key={item.variant}
                  className="flex flex-col items-center justify-between gap-3 rounded-card-sm border border-border bg-bg p-4"
                >
                  <Logo variant={item.variant} width={item.width} />
                  <span className="text-meta text-muted">{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Forced dark navy preview to always verify dark-mode chip treatment */}
          <div className="dark space-y-4 rounded-card border border-border-strong bg-bg p-6 text-text shadow-glass">
            <div className="flex items-center justify-between">
              <h3 className="text-card-title-lg text-text">Dark Navy Backdrop Check</h3>
              <span className="text-meta text-muted">Subtle Drop-Shadow Active</span>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {LOGO_VARIANTS.map((item) => (
                <div
                  key={`dark-${item.variant}`}
                  className="flex flex-col items-center justify-between gap-3 rounded-card-sm border border-border bg-surface p-4"
                >
                  <Logo variant={item.variant} width={item.width} />
                  <span className="text-meta text-muted">{item.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Glass Card, Pills & Buttons */}
      <section className="space-y-6">
        <div>
          <h2 className="text-section-title text-text">Glass Surface, Pills & Buttons</h2>
          <div className="mt-1.5 h-1 w-14 bg-brand-red" />
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Sample Glass Card over patterned backdrop */}
          <div className="bg-checker-backdrop relative overflow-hidden rounded-card border border-border-strong p-4">
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-br from-brand-blue/35 via-brand-red/25 to-brand-yellow/30"
            />
            <article className="relative z-10 rounded-card border border-border-strong bg-surface-glass p-5 shadow-glass backdrop-blur-glass">
              <div className="flex items-center justify-between gap-3">
                <span className="text-meta rounded-pill bg-brand-blue px-3.5 py-1 text-on-brand">
                  PolitiQ
                </span>
                <span className="text-meta text-muted">6 MIN READ</span>
              </div>
              <h3 className="text-card-title-lg mt-4 text-text">
                Key Bill on Digital Privacy Tabled in Lok Sabha Ahead of Monsoon Session
              </h3>
              <p className="text-body mt-2 text-muted">
                Sample frosted glass container using `--surface-glass`, `--blur-glass`, `--border`,
                `--shadow-glass`, and `--radius-card`.
              </p>
            </article>
          </div>

          {/* Pills & Buttons */}
          <div className="flex flex-col justify-between gap-5 rounded-card border border-border bg-surface p-5 shadow-card">
            <div className="space-y-3">
              <span className="text-meta text-muted">Category & Sub-topic Pills</span>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-pill bg-brand-blue px-5 py-2 text-sm font-semibold text-on-brand">
                  PolitiQ
                </span>
                <span className="rounded-pill border border-border bg-surface-glass px-4 py-2 text-sm font-medium text-text">
                  Samaj Central
                </span>
                <span className="text-meta rounded-pill border border-border bg-brand-white px-3.5 py-1 text-brand-blue shadow-card">
                  GOVERNANCE
                </span>
                <span className="text-meta rounded-pill bg-brand-red px-3.5 py-1 text-on-brand">
                  BREAKING
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <span className="text-meta text-muted">Action Buttons & Pagination</span>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="rounded-pill bg-brand-red px-5 py-2.5 text-sm font-bold text-on-brand shadow-card transition-opacity hover:opacity-90"
                >
                  Subscribe now
                </button>
                <button
                  type="button"
                  className="rounded-pill bg-brand-blue px-5 py-2.5 text-sm font-semibold text-on-brand shadow-card transition-opacity hover:opacity-90"
                >
                  Read Full Story
                </button>
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-thumb bg-brand-blue text-sm font-bold text-on-brand">
                    1
                  </span>
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-thumb border border-border bg-surface-glass text-sm font-semibold text-text">
                    2
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Motion System */}
      <MotionShowcase />
    </div>
  );
}
