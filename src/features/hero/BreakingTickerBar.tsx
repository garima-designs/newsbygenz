"use client";

import Link from "next/link";
import { Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { Container } from "@/components/ui/Container";
import { useLocale } from "@/i18n/context";

interface BreakingTickerBarProps {
  text: string;
  textHi?: string;
  href?: string;
  expiresAt?: string;
}

export function BreakingTickerBar({ text, textHi, href, expiresAt }: BreakingTickerBarProps) {
  const { locale } = useLocale();
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    if (!expiresAt?.trim()) return;
    const ms = new Date(expiresAt).getTime();
    if (!Number.isFinite(ms)) return;
    const delay = Math.max(0, ms - Date.now());
    const timer = window.setTimeout(() => setExpired(true), delay);
    return () => window.clearTimeout(timer);
  }, [expiresAt]);

  const display = locale === "hi" && textHi?.trim() ? textHi.trim() : text.trim();
  if (expired || !display) return null;

  const content = (
    <span className="inline-flex items-center gap-2 text-xs font-bold tracking-wide sm:text-sm">
      <span className="inline-flex items-center gap-1 rounded-pill bg-brand-red px-2.5 py-0.5 text-[11px] font-extrabold text-on-brand uppercase">
        <Zap className="h-3 w-3" />
        {locale === "hi" ? "ब्रेकिंग" : "Breaking"}
      </span>
      <span className="truncate">{display}</span>
    </span>
  );

  return (
    <div className="border-b border-brand-red/30 bg-brand-red/10 py-2 text-text">
      <Container>
        {href?.trim() ? (
          <Link
            href={href.trim()}
            className="flex min-h-8 items-center justify-between gap-3 transition-colors hover:text-brand-red"
          >
            {content}
            <span className="shrink-0 text-xs font-bold text-brand-red underline">
              {locale === "hi" ? "पढ़ें →" : "Read →"}
            </span>
          </Link>
        ) : (
          <div className="flex min-h-8 items-center">{content}</div>
        )}
      </Container>
    </div>
  );
}
