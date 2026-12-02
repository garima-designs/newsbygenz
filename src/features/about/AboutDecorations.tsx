import { cn } from "@/lib/utils";

export type ValueIconId = "credible" | "curious" | "youth-first" | "no-cap";

interface IconProps {
  className?: string;
}

/** Three crisp red comic/editorial accent rays used around portraits and banner megaphone. */
export function RedFlashAccent({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 48 44"
      fill="none"
      aria-hidden="true"
      className={cn("pointer-events-none select-none", className)}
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

/** Curved red squiggle accent positioned near the banner right illustration group. */
export function RedSquiggle({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 64 56"
      fill="none"
      aria-hidden="true"
      className={cn("pointer-events-none select-none", className)}
    >
      <path
        d="M12 46C10 38 22 39 20 31C18 24 31 28 31 20C31 12 44 19 47 9"
        stroke="var(--brand-red)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Subtle brand-blue curved dome shapes tucked behind the banner newsprint stack. */
export function BannerBlueHills({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 1200 110"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
      className={cn("pointer-events-none select-none", className)}
    >
      <path d="M170 110C235 42 335 30 420 110H170Z" fill="var(--brand-blue)" opacity="0.72" />
      <path d="M840 110C915 48 1010 42 1095 110H840Z" fill="var(--brand-blue)" opacity="0.68" />
    </svg>
  );
}

/** Full-width bottom wave cutout filled with `var(--bg)` so banner melts into Dark or Light page surface. */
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

/** Outline iconography matched to the 4 Our Values pillars. */
export function ValueIcon({ id, className }: { id: ValueIconId; className?: string }) {
  const shared = cn("h-9 w-9 shrink-0 text-text/90", className);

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
