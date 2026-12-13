"use client";

import { useState } from "react";
import { SafeImage } from "@/components/ui/SafeImage";
import { isAllowedImageSrc } from "@/lib/imageAllowlist";
import { cn } from "@/lib/utils";

const AVATAR_SIZE_CLASSES = {
  xs: "h-7 w-7 text-[11px]",
  sm: "h-9 w-9 text-xs",
  md: "h-11 w-11 text-sm",
  lg: "h-16 w-16 text-lg",
  xl: "h-24 w-24 text-2xl",
} as const;

const AVATAR_SIZES_ATTR = {
  xs: "28px",
  sm: "36px",
  md: "44px",
  lg: "64px",
  xl: "96px",
} as const;

const INITIALS_BG_CLASSES = [
  "bg-[#1e3b84]",
  "bg-[#c8141c]",
  "bg-[#0b3aa4]",
  "bg-[#6d28d9]",
  "bg-[#047857]",
  "bg-[#b45309]",
] as const;

export function getAuthorInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "KB";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function pickPaletteClass(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return INITIALS_BG_CLASSES[hash % INITIALS_BG_CLASSES.length];
}

export function isCustomAvatarUrl(src?: string | null): src is string {
  const clean = typeof src === "string" ? src.trim() : "";
  return Boolean(clean && clean !== "/brand/logo-app-icon.png" && isAllowedImageSrc(clean));
}

interface AuthorAvatarProps {
  src?: string | null;
  name: string;
  size?: keyof typeof AVATAR_SIZE_CLASSES;
  className?: string;
}

export function AuthorAvatar({ src, name, size = "sm", className }: AuthorAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = isCustomAvatarUrl(src) && failedSrc !== src;
  const initials = getAuthorInitials(name);
  const bgClass = pickPaletteClass(name || "Khabar By GenZ");

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border select-none",
        AVATAR_SIZE_CLASSES[size],
        !showImage && `${bgClass} font-heading font-bold text-on-brand`,
        showImage && "bg-surface",
        className
      )}
    >
      {showImage ? (
        <SafeImage
          src={src}
          alt={name}
          fill
          sizes={AVATAR_SIZES_ATTR[size]}
          className="object-cover"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <span aria-hidden="true">{initials}</span>
      )}
    </span>
  );
}
