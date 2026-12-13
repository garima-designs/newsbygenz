import Image from "next/image";
import { SITE_CONFIG } from "@/lib/site.config";
import { cn } from "@/lib/utils";

export type LogoVariant = "horizontal" | "primary" | "app-icon" | "mic" | "khabar" | "wordmark";
export type LogoDarkSurface = "glow" | "none";

interface VariantSpec {
  src: string;
  defaultWidth: number;
  aspectRatio: number;
  frameClassName: string;
  imageClassName: string;
}

const VARIANT_SPECS: Record<LogoVariant, VariantSpec> = {
  horizontal: {
    src: SITE_CONFIG.brandAssets.logoHorizontal,
    defaultWidth: 172,
    aspectRatio: 3.5,
    frameClassName: "overflow-hidden",
    imageClassName: "object-cover object-[50%_47.5%] scale-[1.06]",
  },
  primary: {
    src: SITE_CONFIG.brandAssets.logoPrimary,
    defaultWidth: 176,
    aspectRatio: 1.55,
    frameClassName: "overflow-hidden",
    imageClassName: "object-cover object-[50%_44.5%] scale-[1.18]",
  },
  "app-icon": {
    src: SITE_CONFIG.brandAssets.logoAppIcon,
    defaultWidth: 64,
    aspectRatio: 1,
    frameClassName: "overflow-hidden rounded-[22%]",
    imageClassName: "object-cover object-[50%_48%] scale-[1.22]",
  },
  mic: {
    src: SITE_CONFIG.brandAssets.markMic,
    defaultWidth: 68,
    aspectRatio: 0.85,
    frameClassName: "overflow-hidden",
    imageClassName: "object-cover object-[54%_50.5%] scale-[1.55]",
  },
  khabar: {
    src: SITE_CONFIG.brandAssets.markKhabar,
    defaultWidth: 120,
    aspectRatio: 1.85,
    frameClassName: "overflow-hidden",
    imageClassName: "object-cover object-[52%_44%] scale-[1.42]",
  },
  wordmark: {
    src: SITE_CONFIG.brandAssets.wordmarkGenz,
    defaultWidth: 140,
    aspectRatio: 2.65,
    frameClassName: "overflow-hidden",
    imageClassName: "object-cover object-[50%_49%] scale-[1.25]",
  },
};

export interface LogoProps {
  variant?: LogoVariant;
  /** Width in pixels (takes precedence over `size`). */
  width?: number;
  /** Alias for `width` in pixels. */
  size?: number;
  priority?: boolean;
  /**
   * Controls dark-theme legibility treatment without any background box/chip:
   * - "glow" (default for "horizontal"): subtle white drop-shadow filter in dark mode only
   * - "none" (default for other variants): no dark filter
   */
  darkSurface?: LogoDarkSurface;
  customSrc?: string;
  customDarkSrc?: string;
  className?: string;
}

export function Logo({
  variant = "horizontal",
  width,
  size,
  priority = false,
  darkSurface,
  customSrc,
  customDarkSrc,
  className,
}: LogoProps) {
  const spec = VARIANT_SPECS[variant];
  const resolvedWidth = width ?? size ?? spec.defaultWidth;
  const resolvedHeight = Math.round(resolvedWidth / spec.aspectRatio);
  const resolvedDarkSurface: LogoDarkSurface =
    darkSurface ?? (variant === "horizontal" ? "glow" : "none");

  const applyDarkDropShadow = resolvedDarkSurface === "glow";
  const lightSrc = customSrc?.trim() || spec.src;
  const darkSrc = customDarkSrc?.trim() || lightSrc;
  const hasDistinctDark = Boolean(customDarkSrc?.trim() && darkSrc !== lightSrc);
  const usesCustom = lightSrc !== spec.src || darkSrc !== spec.src;

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center",
        applyDarkDropShadow && !hasDistinctDark && "dark:[filter:var(--filter-logo-dark)]",
        className
      )}
      style={{ width: resolvedWidth, height: resolvedHeight }}
    >
      <span className={cn("relative block h-full w-full", !usesCustom && spec.frameClassName)}>
        <Image
          src={lightSrc}
          alt="Khabar By GenZ"
          width={resolvedWidth}
          height={resolvedHeight}
          sizes={`${resolvedWidth}px`}
          priority={priority}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          unoptimized={lightSrc.startsWith("http") || lightSrc.startsWith("/uploads/")}
          className={cn(
            "h-full w-full select-none",
            usesCustom ? "object-contain" : spec.imageClassName,
            hasDistinctDark && "dark:hidden"
          )}
        />
        {hasDistinctDark && (
          <Image
            src={darkSrc}
            alt="Khabar By GenZ"
            width={resolvedWidth}
            height={resolvedHeight}
            sizes={`${resolvedWidth}px`}
            priority={priority}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            unoptimized={darkSrc.startsWith("http") || darkSrc.startsWith("/uploads/")}
            className="hidden h-full w-full object-contain select-none dark:block"
          />
        )}
      </span>
    </span>
  );
}
