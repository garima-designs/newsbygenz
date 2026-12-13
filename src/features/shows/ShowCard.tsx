"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SafeImage } from "@/components/ui/SafeImage";
import { prefersReducedMotion } from "@/hooks/useReveal";
import { useLocale } from "@/i18n/context";
import { localized } from "@/i18n/localized";
import type { Show } from "@/types";

interface ShowCardProps {
  show: Show;
}

const MAX_TILT_DEG = 6;

export function ShowCard({ show }: ShowCardProps) {
  const { locale } = useLocale();
  const localizedShow = localized(show, locale);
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
      className="group relative aspect-[224/396] w-[68vw] shrink-0 snap-start overflow-hidden rounded-[var(--radius-card)] border border-border shadow-card transition-[transform,box-shadow] duration-300 ease-[var(--ease-out)] hover:-translate-y-1 hover:shadow-glass active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 sm:w-[216px] lg:w-[224px]"
      style={{
        backgroundImage: `var(--${show.gradient})`,
        transform: tilt.active
          ? `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(-6px)`
          : undefined,
      }}
    >
      <SafeImage
        src={show.coverImage}
        alt={localizedShow.title}
        fill
        loading="lazy"
        placeholder={show.blurDataURL ? "blur" : undefined}
        blurDataURL={show.blurDataURL}
        sizes="(max-width: 640px) 72vw, (max-width: 1024px) 205px, 186px"
        className="object-cover opacity-100 transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-[1.06] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      />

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
        <h3 className="font-heading text-xl leading-[1.08] font-bold text-on-brand">
          {localizedShow.title}
        </h3>
        <span
          aria-hidden="true"
          className="shrink-0 -translate-x-1 text-base font-bold text-brand-yellow opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-x-0 group-hover:opacity-100 motion-reduce:hidden"
        >
          →
        </span>
      </div>
    </article>
  );
}
