"use client";

import type { CSSProperties, ElementType, ReactNode } from "react";
import { useReveal } from "@/hooks/useReveal";
import { cn } from "@/lib/utils";

export type RevealVariant =
  "fade-up" | "fade-in" | "scale-in" | "slide-left" | "slide-right" | "clip-reveal" | "pop-up";

interface RevealProps {
  as?: ElementType;
  variant?: RevealVariant;
  delay?: number;
  stagger?: number;
  threshold?: number;
  rootMargin?: string;
  once?: boolean;
  immediate?: boolean;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

/**
 * Declarative scroll/viewport reveal wrapper with server-safe visibility and reduced-motion parity.
 */
export function Reveal({
  as: Component = "div",
  variant = "fade-up",
  delay = 0,
  stagger = 0,
  threshold = 0.15,
  rootMargin = "0px 0px -10% 0px",
  once = true,
  immediate = false,
  className,
  style,
  children,
}: RevealProps) {
  const { ref, isVisible } = useReveal<HTMLDivElement>({
    threshold,
    rootMargin,
    once,
    disabled: immediate,
  });

  const computedDelay = delay + stagger;
  const mergedStyle = {
    ...(computedDelay > 0 ? { "--reveal-delay": `${computedDelay}ms` } : {}),
    ...style,
  } as CSSProperties;

  return (
    <Component
      ref={ref}
      data-reveal={variant}
      data-revealed={isVisible ? "true" : "false"}
      className={cn(className)}
      style={mergedStyle}
    >
      {children}
    </Component>
  );
}

interface RevealGroupProps {
  as?: ElementType;
  staggerMs?: number;
  variant?: RevealVariant;
  threshold?: number;
  rootMargin?: string;
  once?: boolean;
  immediate?: boolean;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

/**
 * Container observing a single intersection boundary and staggering direct children by `--stagger-step` (default 70ms).
 * Wrap or style children cleanly via `RevealItem` or `[data-reveal-child]`.
 */
export function RevealGroup({
  as: Component = "div",
  staggerMs = 70,
  threshold = 0.15,
  rootMargin = "0px 0px -10% 0px",
  once = true,
  immediate = false,
  className,
  style,
  children,
}: RevealGroupProps) {
  const { ref, isVisible } = useReveal<HTMLDivElement>({
    threshold,
    rootMargin,
    once,
    disabled: immediate,
  });

  const mergedStyle = {
    "--stagger-step": `${staggerMs}ms`,
    ...style,
  } as CSSProperties;

  return (
    <Component
      ref={ref}
      data-reveal-group="true"
      data-revealed={isVisible ? "true" : "false"}
      className={cn(className)}
      style={mergedStyle}
    >
      {children}
    </Component>
  );
}

interface RevealItemProps {
  as?: ElementType;
  index: number;
  variant?: RevealVariant;
  revealed?: boolean;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

/**
 * Staggered child inside a `<RevealGroup>` whose reveal state inherits cleanly from its parent group or explicit prop.
 */
export function RevealItem({
  as: Component = "div",
  index,
  variant = "fade-up",
  revealed,
  className,
  style,
  children,
}: RevealItemProps) {
  const { ref, isVisible } = useReveal<HTMLDivElement>({ disabled: revealed !== undefined });
  const isRevealed = revealed ?? isVisible;

  return (
    <Component
      ref={revealed === undefined ? ref : undefined}
      data-reveal-child={variant}
      data-revealed={isRevealed ? "true" : "false"}
      className={cn(className)}
      style={{ "--stagger-index": index, ...style } as CSSProperties}
    >
      {children}
    </Component>
  );
}
