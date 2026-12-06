import type { ImageProps } from "next/image";
import { SafeImage } from "@/components/ui/SafeImage";
import { cn } from "@/lib/utils";

interface StickerImageProps extends Omit<ImageProps, "alt"> {
  alt: string;
  className?: string;
}

/**
 * Thin wrapper around Next `Image` (`SafeImage`) adding uniform sticker drop shadow
 * and crisp containment for transparent WebP cutouts across Light and Dark surfaces.
 */
export function StickerImage({ alt, className, style, ...props }: StickerImageProps) {
  return (
    <SafeImage
      alt={alt}
      className={cn("object-contain", className)}
      style={{ filter: "var(--about-sticker-shadow)", ...style }}
      {...props}
    />
  );
}
