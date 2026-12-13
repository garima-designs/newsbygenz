"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { SafeImage } from "@/components/ui/SafeImage";
import { prefersReducedMotion } from "@/hooks/useReveal";
import { useLocale } from "@/i18n/context";
import { localized } from "@/i18n/localized";
import { isAllowedImageSrc } from "@/lib/imageAllowlist";
import type { Show } from "@/types";

interface ShowCardProps {
  show: Show;
}

const MAX_TILT_DEG = 6;

export function ShowCard({ show }: ShowCardProps) {
  const { locale } = useLocale();
  const localizedShow = localized(show, locale);
  const rawLink = show.link?.trim() ?? "";
  const isInternalLink = rawLink.startsWith("/") && !rawLink.startsWith("//");
  const isExternalLink = /^https?:\/\//i.test(rawLink);
  const hasCoverImage = isAllowedImageSrc(show.coverImage);
  const cardRef = useRef<HTMLElement>(null);
  const rafRef = useRef<number | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 0, gy: 0, active: false });

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const canTilt = useCallback(() => {
    if (typeof window === "undefined" || prefersReducedMotion()) return false;
    return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  }, []);

  function handlePointerMove(event: React.PointerEvent<HTMLElement>) {
    if (!canTilt() || event.pointerType !== "mouse" || !cardRef.current) return;
    const clientX = event.clientX;
    const clientY = event.clientY;
    const rect = cardRef.current.getBoundingClientRect();

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }

    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const nx = ((clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      const ny = ((clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
      setTilt({
        rx: Number((-ny * MAX_TILT_DEG).toFixed(2)),
        ry: Number((nx * MAX_TILT_DEG).toFixed(2)),
        gx: Number((nx * 32).toFixed(1)),
        gy: Number((ny * 32).toFixed(1)),
        active: true,
      });
    });
  }

  function handlePointerLeave() {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setTilt({ rx: 0, ry: 0, gx: 0, gy: 0, active: false });
  }

  return (
    <article
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="card-interactive group relative aspect-[9/14] w-full min-w-0 overflow-hidden rounded-[var(--radius-showcase)] border border-border shadow-card"
      style={{
        backgroundImage: `var(--${show.gradient})`,
        transform: tilt.active
          ? `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(-6px)`
          : undefined,
      }}
    >
      {hasCoverImage && (
        <SafeImage
          src={show.coverImage}
          alt={localizedShow.title}
          fill
          loading="lazy"
          placeholder={show.blurDataURL ? "blur" : undefined}
          blurDataURL={show.blurDataURL}
          sizes="(max-width: 640px) 68vw, (max-width: 1024px) 216px, 224px"
          className="card-interactive-img object-cover opacity-100"
        />
      )}

      {/* Interactive pointer-tracking gloss sheen via GPU translate3d */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-1/3 z-15 rounded-full bg-radial from-brand-white/30 via-brand-white/10 to-transparent opacity-0 transition-opacity duration-200 motion-reduce:hidden"
        style={{
          opacity: tilt.active ? 0.85 : 0,
          transform: `translate3d(${tilt.gx}%, ${tilt.gy}%, 0)`,
        }}
      />

      <div
        aria-hidden="true"
        className="absolute inset-0 z-10"
        style={{ backgroundImage: "var(--show-overlay-bottom)" }}
      />

      <div className="relative z-20 flex h-full items-end justify-between gap-2 p-5">
        <h3 className="py-[0.08em] font-heading text-xl leading-[1.15] font-bold text-brand-white">
          {localizedShow.title}
        </h3>
        {(isInternalLink || isExternalLink) && (
          <span
            aria-hidden="true"
            className="card-interactive-arrow shrink-0 text-base font-bold text-brand-yellow"
          >
            →
          </span>
        )}
      </div>
      {isInternalLink && (
        <Link
          href={rawLink}
          aria-label={localizedShow.title}
          className="absolute inset-0 z-20 rounded-[var(--radius-showcase)]"
        />
      )}
      {isExternalLink && (
        <a
          href={rawLink}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={localizedShow.title}
          className="absolute inset-0 z-20 rounded-[var(--radius-showcase)]"
        />
      )}
    </article>
  );
}
