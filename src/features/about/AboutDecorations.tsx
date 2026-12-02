import { SafeImage } from "@/components/ui/SafeImage";
import { cn } from "@/lib/utils";
import type { CategorySlug } from "@/types";

export type ValueIconId = "credible" | "curious" | "youth-first" | "no-cap";
export type WorkflowStepId = "spot" | "verify" | "simplify" | "share";

export type AboutPortraitKey = "group-four" | "person-mic" | "person-notebook" | "person-camera";
export type AboutPortraitAssets = Record<AboutPortraitKey, string>;

export const DEFAULT_ABOUT_PORTRAIT_ASSETS: AboutPortraitAssets = {
  "group-four": "/about/group-four.webp",
  "person-mic": "/about/person-mic.webp",
  "person-notebook": "/about/person-notebook.webp",
  "person-camera": "/about/person-camera.webp",
};

interface IconProps {
  className?: string;
}

/** Three crisp red comic/editorial accent rays with optional subtle pulse motion. */
export function RedFlashAccent({ className, pulse = false }: IconProps & { pulse?: boolean }) {
  return (
    <svg
      viewBox="0 0 48 44"
      fill="none"
      aria-hidden="true"
      className={cn(
        "pointer-events-none select-none",
        pulse && "animate-about-flash-pulse motion-reduce:animate-none",
        className
      )}
    >
      <path
        d="M8 22L17 7M20 27L35 16M25 36L42 33"
        stroke="var(--brand-red)"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Full-width bottom wave cutout filled with `var(--bg)` so banner flows cleanly into Light or Dark pages. */
export function BannerWaveCutout({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 1440 44"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
      className={cn("pointer-events-none block w-full select-none", className)}
    >
      <path d="M0 16C240 38 480 42 740 24C1010 6 1230 8 1440 28V44H0V16Z" fill="var(--bg)" />
    </svg>
  );
}

interface FramedPersonPortraitProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  variant: "group" | "compact" | "wide";
}

/**
 * Clips each editorial portrait inside a shaped brand-blue frame with a thick white
 * sticker outline, soft shadow, yellow accent dot, and pulsing red flash rays so edges
 * remain crisp on both Dark and Light backgrounds.
 */
export function FramedPersonPortrait({
  src,
  alt,
  width,
  height,
  variant,
}: FramedPersonPortraitProps) {
  const isGroup = variant === "group";
  const isWide = variant === "wide";

  return (
    <div
      className={cn(
        "relative shrink-0",
        isGroup
          ? "animate-about-float mx-auto w-[280px] motion-reduce:animate-none sm:w-[370px] lg:w-[420px]"
          : isWide
            ? "w-[136px] sm:w-[176px]"
            : "w-[116px] sm:w-[138px]"
      )}
    >
      {/* Yellow dot sticker accent */}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute z-20 rounded-full bg-brand-yellow shadow-card",
          isGroup
            ? "bottom-3 -left-2 h-6 w-6 sm:bottom-5 sm:-left-3 sm:h-8 sm:w-8"
            : "-top-1 -left-1 h-4 w-4 sm:h-5 sm:w-5"
        )}
      />

      {/* Red flash burst outside top-right rim */}
      <RedFlashAccent
        pulse
        className={cn(
          "absolute z-20",
          isGroup
            ? "-top-3 right-2 h-10 w-10 sm:-top-2 sm:right-4 sm:h-12 sm:w-12"
            : "-top-2 -right-2 h-7 w-7 sm:h-8 sm:w-8"
        )}
      />

      {/* Shaped blue sticker container clipping portrait cleanly */}
      <div
        className={cn(
          "relative overflow-hidden border-4 border-brand-white bg-brand-blue shadow-glass sm:border-[5px]",
          isGroup
            ? "aspect-[372/260] w-full rounded-[46%_54%_50%_50%/52%_46%_54%_48%]"
            : "aspect-square w-full rounded-[54%_46%_48%_52%/48%_54%_46%_52%]"
        )}
      >
        <SafeImage
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading="lazy"
          className="h-full w-full object-cover object-bottom"
        />
      </div>
    </div>
  );
}

/** Outline iconography matched to the 4 Our Values pillars. */
export function ValueIcon({ id, className }: { id: ValueIconId; className?: string }) {
  const shared = cn("h-9 w-9 shrink-0 text-brand-blue dark:text-on-brand", className);

  switch (id) {
    case "credible":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <path
            d="M12 3L4.5 6.2V11.8C4.5 16.3 7.7 20.1 12 21.3C16.3 20.1 19.5 16.3 19.5 11.8V6.2L12 3Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9 12.2L11.1 14.3L15.4 10"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "curious":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <circle cx="10.5" cy="10.5" r="6.25" stroke="currentColor" strokeWidth="1.8" />
          <path d="M15.2 15.2L20 20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "youth-first":
      return (
        <svg viewBox="0 0 28 24" fill="none" aria-hidden="true" className={shared}>
          <circle cx="14" cy="7.5" r="2.75" stroke="currentColor" strokeWidth="1.75" />
          <path
            d="M9.5 18.5C9.5 15.7 11.5 13.7 14 13.7C16.5 13.7 18.5 15.7 18.5 18.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <circle cx="7" cy="9.5" r="2.1" stroke="currentColor" strokeWidth="1.65" />
          <path
            d="M3.5 18.5C3.5 16.3 5 14.6 7 14.6"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <circle cx="21" cy="9.5" r="2.1" stroke="currentColor" strokeWidth="1.65" />
          <path
            d="M24.5 18.5C24.5 16.3 23 14.6 21 14.6"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
        </svg>
      );
    case "no-cap":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <path
            d="M13.2 2.8L5.5 13.4H11.6L10.6 21.2L18.5 10.6H12.4L13.2 2.8Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

/** Category beat outline icon used in "What We Cover". */
export function CategoryCoverIcon({ slug, className }: { slug: CategorySlug; className?: string }) {
  const shared = cn("h-6 w-6 shrink-0", className);

  switch (slug) {
    case "politiq":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <path
            d="M3 20h18M5 20V10m4 10V10m6 10V10m4 10V10M3 10l9-6 9 6H3Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "genz":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <path
            d="M12 3l2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 8.2l5-.7L12 3Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "samajik-vibe":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M3.5 12h17M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"
            stroke="currentColor"
            strokeWidth="1.6"
          />
        </svg>
      );
    case "hisaab-kitaab":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <path
            d="M4 19h16M6 15l4-4 3 3 5-6"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M15 8h3v3"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "hustle":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <path
            d="M14 4l6 6-7.5 7.5a3 3 0 0 1-2.1.9H6v-4.4a3 3 0 0 1 .9-2.1L14 4Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M5 19l-2 2M15 9l-2-2"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case "virasaat":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <path
            d="M4 20h16M7 20V11a5 5 0 0 1 10 0v9M12 3v3"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "sports-zila":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <path
            d="M8 4h8v5a4 4 0 0 1-8 0V4ZM5 5h3v3a3 3 0 0 1-3-3ZM19 5h-3v3a3 3 0 0 0 3-3ZM12 13v5M8 20h8"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

/** Workflow step outline icon used in "How We Work". */
export function WorkflowStepIcon({ id, className }: { id: WorkflowStepId; className?: string }) {
  const shared = cn("h-5 w-5 shrink-0", className);

  switch (id) {
    case "spot":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case "verify":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <path
            d="M9 12.5l2.2 2.2L15.8 10M12 3l7 3v5.5c0 4.5-3 8.2-7 9.5-4-1.3-7-5-7-9.5V6l7-3Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "simplify":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <path
            d="M5 7h14M5 12h10M5 17h7"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      );
    case "share":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <circle cx="18" cy="5" r="2.5" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="6" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="18" cy="19" r="2.5" stroke="currentColor" strokeWidth="1.8" />
          <path d="M8.3 10.9l7.4-4.3M8.3 13.1l7.4 4.3" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
  }
}
