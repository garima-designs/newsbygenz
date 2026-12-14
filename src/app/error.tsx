"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Logo } from "@/components/brand/Logo";
import { Container } from "@/components/ui/Container";
import { HomeIcon } from "@/components/ui/HomeIcon";
import { getPillClassName } from "@/components/ui/Pill";
import { useMessages } from "@/i18n/context";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  const messages = useMessages();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Container as="section" className="py-14 md:py-20">
      <div className="mx-auto max-w-xl rounded-card border border-border bg-surface p-8 text-center shadow-card md:p-10">
        <div className="mb-5 flex justify-center">
          <Logo variant="horizontal" width={168} priority />
        </div>
        <h1 className="text-section-title text-[var(--heading)]">{messages.errors.errorTitle}</h1>
        <div className="mx-auto mt-2.5 h-1 w-14 rounded-full bg-brand-red" />
        <p className="text-body mt-4 text-[var(--text-secondary)]">
          {messages.errors.errorMessage}
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className={getPillClassName("red", "md", "h-11 px-6 font-bold")}
          >
            {messages.errors.tryAgain}
          </button>
          <Link href="/" className={getPillClassName("blue", "md", "h-11 gap-2 px-6 font-bold")}>
            <HomeIcon className="h-4 w-4 shrink-0" />
            <span>{messages.errors.goHome}</span>
          </Link>
        </div>
      </div>
    </Container>
  );
}
