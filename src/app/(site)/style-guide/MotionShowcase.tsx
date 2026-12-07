"use client";

import { useState } from "react";
import { FlashLines } from "@/components/ui/FlashLines";
import { getPillClassName } from "@/components/ui/Pill";

const REVEAL_DEMOS = [
  { id: "fade-up", label: "fade-up", desc: "18px translateY + opacity over 700ms --ease-out" },
  { id: "scale-in", label: "scale-in", desc: "0.94 -> 1 scale entrance for cards & popovers" },
  { id: "slide-left", label: "slide-left", desc: "24px horizontal reveal for two-column stories" },
  { id: "clip-reveal", label: "clip-reveal", desc: "Editorial bottom-up mask reveal" },
] as const;

export function MotionShowcase() {
  const [replayKey, setReplayKey] = useState(0);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-section-title text-text">Motion System</h2>
          <div className="mt-1.5 h-1 w-14 bg-brand-red" />
        </div>
        <button
          type="button"
          onClick={() => setReplayKey((n) => n + 1)}
          className={getPillClassName("blue", "sm", "btn-press cursor-pointer")}
        >
          Replay Entrances
        </button>
      </div>

      {/* Motion Timing & Easing Tokens */}
      <div className="grid gap-3 rounded-card border border-border bg-surface p-5 shadow-card sm:grid-cols-5">
        {[
          { token: "--ease-out", val: "cubic-bezier(0.22, 1, 0.36, 1)" },
          { token: "--ease-spring", val: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
          { token: "--dur-fast", val: "150ms" },
          { token: "--dur-base", val: "300ms" },
          { token: "--dur-slow", val: "700ms" },
        ].map((item) => (
          <div key={item.token} className="rounded-thumb border border-border bg-bg p-3">
            <p className="font-mono text-xs font-semibold text-brand-blue">{item.token}</p>
            <p className="mt-1 font-mono text-[11px] text-muted">{item.val}</p>
          </div>
        ))}
      </div>

      {/* Replayable Reveal Variants + Micro-Interactions */}
      <div key={replayKey} className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {REVEAL_DEMOS.map((demo, idx) => (
          <div
            key={demo.id}
            data-reveal={demo.id}
            data-revealed="true"
            style={{
              animation: `kbg-${demo.id} var(--dur-slow) var(--ease-out) ${idx * 70}ms both`,
            }}
            className="rounded-card-sm border border-border bg-surface p-4 shadow-card"
          >
            <span className="text-meta rounded-pill bg-about-badge px-2.5 py-0.5 text-about-badge-text">
              {demo.label}
            </span>
            <p className="mt-2.5 text-sm text-muted">{demo.desc}</p>
          </div>
        ))}
      </div>

      {/* Interactive Micro-Patterns */}
      <div className="grid gap-4 md:grid-cols-4">
        <div className="flex flex-col justify-between gap-3 rounded-card-sm border border-border bg-surface p-4 shadow-card">
          <span className="text-meta text-muted">CTA Press + Shine</span>
          <button
            type="button"
            className={getPillClassName("red", "md", "btn-press btn-shine w-full font-bold")}
          >
            Subscribe now
          </button>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-card-sm border border-border bg-surface p-4 shadow-card">
          <span className="text-meta text-muted">Underline Draw</span>
          <div>
            <span className="link-underline font-heading text-base font-bold text-text">
              Hover link sweep
            </span>
            <span className="animate-underline-draw mt-2 block h-1 w-16 rounded-full bg-brand-red" />
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-card-sm border border-border bg-surface p-4 shadow-card">
          <span className="text-meta text-muted">Skeleton Shimmer</span>
          <div className="space-y-2">
            <div className="skeleton-shimmer h-4 w-4/5 rounded-pill bg-bg" />
            <div className="skeleton-shimmer h-4 w-3/5 rounded-pill bg-bg" />
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-card-sm border border-border bg-surface p-4 shadow-card">
          <span className="text-meta text-muted">Float & Pulse Lines</span>
          <div className="flex items-center justify-around py-1">
            <span className="motion-float inline-block h-6 w-6 rounded-full bg-brand-yellow shadow-card" />
            <FlashLines outlined className="motion-pulse-lines h-8 w-8" />
          </div>
        </div>
      </div>
    </section>
  );
}
