"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface SafeImageProps extends Omit<ImageProps, "onError"> {
  fallbackClassName?: string;
}

/**
 * Image wrapper that gracefully falls back to a branded gradient backdrop
 * when an editorial asset fails to load, and skips optimizer overhead on SVGs.
 */
export function SafeImage({ src, alt, className, fallbackClassName, ...props }: SafeImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const srcKey = typeof src === "string" ? src : "";
  const isError = Boolean(srcKey) && failedSrc === srcKey;

  if (!srcKey || isError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          "h-full w-full bg-gradient-to-br from-brand-blue/40 via-surface to-brand-red/30",
          fallbackClassName,
          className
        )}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      unoptimized={srcKey.endsWith(".svg") || srcKey.startsWith("/uploads/")}
      className={className}
      onError={() => setFailedSrc(srcKey)}
      {...props}
    />
  );
}
