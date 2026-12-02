import { cn } from "@/lib/utils";

export type ValueIconId = "credible" | "curious" | "youth-first" | "no-cap";

export type AboutPortraitKey = "people-group" | "person-mic" | "person-pen" | "person-camera";
export type AboutPortraitAssets = Record<AboutPortraitKey, string>;

export const DEFAULT_ABOUT_PORTRAIT_ASSETS: AboutPortraitAssets = {
  "people-group": "/about/people-group.webp",
  "person-mic": "/about/person-mic.webp",
  "person-pen": "/about/person-pen.webp",
  "person-camera": "/about/person-camera.webp",
};

interface IconProps {
  className?: string;
}

/** Three crisp crimson sticker-style flash lines above people portraits. */
export function RedFlashAccent({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 54 48"
      fill="none"
      aria-hidden="true"
      className={cn("pointer-events-none select-none", className)}
    >
      <path
        d="M11 23L19 7M24 28L39 17M29 39L47 36"
        stroke="var(--brand-white)"
        strokeWidth="7.5"
        strokeLinecap="round"
      />
      <path
        d="M11 23L19 7M24 28L39 17M29 39L47 36"
        stroke="var(--brand-red)"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Soft dark-blue circular backdrop behind the Who We Are? group-of-four cutout. */
export function AboutGroupBlob({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 420 420"
      fill="none"
      aria-hidden="true"
      className={cn("pointer-events-none select-none", className)}
    >
      <circle cx="210" cy="210" r="196" fill="var(--about-blob-bg)" />
    </svg>
  );
}

/** Light-blue outline iconography matched directly to the 4 Our Values pillars. */
export function ValueIcon({ id, className }: { id: ValueIconId; className?: string }) {
  const shared = cn("h-9 w-9 shrink-0 text-about-badge", className);

  switch (id) {
    case "credible":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <path
            d="M12 3L4.5 6.2V11.8C4.5 16.3 7.7 20.1 12 21.3C16.3 20.1 19.5 16.3 19.5 11.8V6.2L12 3Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9 12.2L11.1 14.3L15.4 10"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "curious":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <circle cx="10.5" cy="10.5" r="6.25" stroke="currentColor" strokeWidth="1.85" />
          <path d="M15.2 15.2L20 20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "youth-first":
      return (
        <svg viewBox="0 0 28 24" fill="none" aria-hidden="true" className={shared}>
          <circle cx="14" cy="7.5" r="2.75" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M9.5 18.5C9.5 15.7 11.5 13.7 14 13.7C16.5 13.7 18.5 15.7 18.5 18.5"
            stroke="currentColor"
            strokeWidth="1.8"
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
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}
