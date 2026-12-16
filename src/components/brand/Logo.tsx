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

const MASTER_LOGO_ASPECT_RATIO = 884 / 558;

const VARIANT_SPECS: Record<LogoVariant, VariantSpec> = {
  horizontal: {
    src: SITE_CONFIG.brandAssets.logoHorizontal,
    defaultWidth: 96,
    aspectRatio: MASTER_LOGO_ASPECT_RATIO,
    frameClassName: "",
    imageClassName: "object-contain object-center",
  },
  primary: {
    src: SITE_CONFIG.brandAssets.logoPrimary,
    defaultWidth: 120,
    aspectRatio: MASTER_LOGO_ASPECT_RATIO,
    frameClassName: "",
    imageClassName: "object-contain object-center",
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
  /** Kept for backward compatibility; unused so logo renders cleanly without glow/borders. */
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
  customSrc,
  customDarkSrc,
  className,
}: LogoProps) {
  const spec = VARIANT_SPECS[variant];
  const resolvedWidth = width ?? size ?? spec.defaultWidth;
  const resolvedHeight = Math.round(resolvedWidth / spec.aspectRatio);

  const normalizeLogoSrc = (raw?: string): string => {
    const clean = raw?.trim() || "";
    if (!clean) return "";
    if (/^\/brand\/logo-(horizontal|primary)\.png/i.test(clean)) {
      return spec.src;
    }
    return clean;
  };

  const lightSrc = normalizeLogoSrc(customSrc) || spec.src;
  const darkSrc = normalizeLogoSrc(customDarkSrc) || lightSrc;
  const hasDistinctDark = Boolean(customDarkSrc?.trim() && darkSrc !== lightSrc);
  const usesCustom = lightSrc !== spec.src || darkSrc !== spec.src;

  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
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
