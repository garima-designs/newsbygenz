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
export function StickerImage({ alt, className, ...props }: StickerImageProps) {
  return (
    <SafeImage
      alt={alt}
      className={cn(
        "object-contain drop-shadow-[0_10px_20px_rgba(15,23,42,0.16)] dark:drop-shadow-[0_14px_26px_rgba(2,6,18,0.58)]",
        className
      )}
      {...props}
    />
  );
}
