"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useLocale, useMessages } from "@/i18n/context";
import { cn } from "@/lib/utils";

export function FooterStayUpdated({
  subscribeText,
  subscribeUrl,
}: {
  subscribeText?: string;
  subscribeUrl?: string;
}) {
  const { locale } = useLocale();
  const messages = useMessages();
  const { footer } = messages;
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "done" | "error">("idle");
  const [feedback, setFeedback] = useState("");

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setStatus("error");
      setFeedback(footer.subscribeError);
      return;
    }

    setStatus("submitting");
    setFeedback("");
    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Footer Subscriber",
          email: trimmed,
          subject: "Newsletter Subscription",
          message: `Newsletter subscription request from footer (${locale}).`,
          category: "general",
        }),
      });
      if (res.ok) {
        setStatus("done");
        setFeedback(footer.subscribeSuccess);
        setEmail("");
        return;
      }
      setStatus("error");
      setFeedback(footer.subscribeError);
    } catch {
      setStatus("error");
      setFeedback(footer.subscribeError);
    }
  }

  const resolvedSubscribeLabel =
    subscribeText?.trim() && locale === "en" ? subscribeText.trim() : footer.subscribeCta;
  const isExternalSubscribe =
    Boolean(subscribeUrl?.trim()) && /^https?:\/\//i.test(subscribeUrl!.trim());

  return (
    <div className="space-y-4">
      <h2 className="font-heading text-sm font-bold tracking-[0.06em] text-footer-text uppercase">
        {footer.stayUpdatedHeading}
      </h2>
      <p className="font-sans text-sm leading-relaxed text-footer-muted">
        {footer.stayUpdatedBody}
      </p>

      {isExternalSubscribe ? (
        <a
          href={subscribeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-press inline-flex min-h-11 items-center justify-center rounded-pill bg-brand-red px-5 py-2 font-heading text-sm font-bold text-brand-white shadow-card transition-opacity hover:opacity-95"
        >
          {resolvedSubscribeLabel}
        </a>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-2.5" noValidate>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="footer-newsletter-email" className="sr-only">
              {footer.emailAria}
            </label>
            <input
              id="footer-newsletter-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (status !== "idle") setStatus("idle");
              }}
              placeholder={footer.emailPlaceholder}
              className="focus:border-footer-link-hover min-h-11 flex-1 rounded-pill border border-footer-border bg-bg/10 px-4 text-sm text-footer-text placeholder:text-footer-muted/75 focus:outline-none"
            />
            <button
              type="submit"
              disabled={status === "submitting"}
              className="btn-press inline-flex min-h-11 shrink-0 items-center justify-center rounded-pill bg-brand-red px-5 py-2 font-heading text-sm font-bold text-brand-white shadow-card transition-opacity hover:opacity-95 disabled:opacity-60"
            >
              {status === "submitting" ? footer.subscribing : resolvedSubscribeLabel}
            </button>
          </div>
          {feedback && (
            <p
              role="status"
              className={cn(
                "text-xs font-medium",
                status === "error" ? "text-brand-red" : "text-footer-hover"
              )}
            >
              {feedback}
            </p>
          )}
        </form>
      )}

      <div>
        <Link
          href="/tips"
          className="btn-press inline-flex min-h-10 items-center justify-center rounded-pill border border-footer-border px-4 py-1.5 font-heading text-xs font-bold tracking-wide text-footer-text transition-colors hover:border-footer-hover hover:text-footer-hover motion-reduce:transition-none"
        >
          {footer.sendTipCta}
        </Link>
      </div>
    </div>
  );
}

export function FooterBackToTopButton({ label }: { label: string }) {
  function scrollTop() {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
  }

  return (
    <button
      type="button"
      onClick={scrollTop}
      aria-label={label}
      className="btn-press inline-flex min-h-10 items-center gap-1.5 rounded-pill border border-footer-border px-3.5 py-1.5 font-heading text-xs font-bold text-footer-text transition-colors hover:border-footer-hover hover:text-footer-hover motion-reduce:transition-none md:min-h-8"
    >
      <span>{label}</span>
      <span aria-hidden="true">↑</span>
    </button>
  );
}
