"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";
import { cloudinaryImageLoader, isCloudinaryUrl } from "@/lib/cloudinary";
import { isAllowedImageSrc } from "@/lib/imageAllowlist";
import { cn } from "@/lib/utils";

const DEFAULT_BLUR_DATA_URL =
  "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNiIgaGVpZ2h0PSIxMCIgdmlld0JveD0iMCAwIDE2IDEwIj48ZGVmcz48bGluZWFyR3JhZGllbnQgaWQ9ImciIHgwPSIwIiB5MT0iMCIgeDE9IjEiIHkyPSIxIj48c3RvcCBvZmZzZXQ9IjAlIiBzdG9wLWNvbG9yPSIjZDJkYmVjIi8+PHN0b3Agb2Zmc2V0PSIxMDAlIiBzdG9wLWNvbG9yPSIjZTVlOWYyIi8+PC9saW5lYUdyYWRpZW50PjwvZGVmcz48cmVjdCB3aWR0aD0iMTYiIGhlaWdodD0iMTAiIGZpbGw9InVybCgjZykiLz48L3N2Zz4=";

interface SafeImageProps extends ImageProps {
  fallbackClassName?: string;
}

/**
 * Image wrapper with instant SVG blur placeholder fallback to prevent layout shift (CLS)
 * and a branded gradient fallback when an editorial asset fails to load.
 */
export function SafeImage({
  src,
  alt,
  className,
  fallbackClassName,
  placeholder,
  blurDataURL,
  onError,
  ...props
}: SafeImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const srcKey = typeof src === "string" ? src.trim() : "";
  const isAllowed = isAllowedImageSrc(srcKey);
  const isSvg = srcKey.endsWith(".svg") || srcKey.startsWith("data:image/svg");
  const isError = Boolean(srcKey) && failedSrc === srcKey;

  if (!srcKey || !isAllowed || isError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          "h-full w-full bg-gradient-to-br from-brand-blue/35 via-surface to-brand-red/25",
          fallbackClassName,
          className
        )}
      />
    );
  }

  const useBlur = !isSvg && Boolean(blurDataURL || props.priority || props.loading === "eager");

  return (
    <Image
      src={src}
      alt={alt}
      loader={props.loader ?? (isCloudinaryUrl(srcKey) ? cloudinaryImageLoader : undefined)}
      unoptimized={isSvg || srcKey.startsWith("/uploads/")}
      placeholder={useBlur ? (placeholder ?? "blur") : undefined}
      blurDataURL={useBlur ? blurDataURL || DEFAULT_BLUR_DATA_URL : undefined}
      className={className}
      onError={(e) => {
        setFailedSrc(srcKey);
        onError?.(e);
      }}
      {...props}
    />
  );
}
