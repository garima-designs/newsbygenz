"use client";

import { Mail } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { useLocale, useMessages } from "@/i18n/context";
import { cn } from "@/lib/utils";

export function FooterStayUpdated({
  subscribeText,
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
  const submittedEmailsRef = useRef(new Set<string>());

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (status === "submitting") return;

    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setStatus("error");
      setFeedback(footer.subscribeError);
      return;
    }

    const normalized = trimmed.toLowerCase();
    if (submittedEmailsRef.current.has(normalized)) {
      setStatus("done");
      setFeedback(footer.subscribeDuplicate);
      return;
    }

    setStatus("submitting");
    setFeedback("");
    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Newsletter Subscriber",
          email: trimmed,
          subject: "Newsletter Subscription",
          message: `Newsletter subscription request from footer (${locale}).`,
          category: "general",
        }),
      });
      if (res.ok) {
        submittedEmailsRef.current.add(normalized);
        setStatus("done");
        setFeedback(footer.subscribeSuccess);
        setEmail("");
        return;
      }
      const errData = (await res.json().catch(() => null)) as { error?: string } | null;
      setStatus("error");
      setFeedback(errData?.error?.trim() || footer.subscribeError);
    } catch {
      setStatus("error");
      setFeedback(footer.subscribeError);
    }
  }

  const resolvedSubscribeLabel =
    subscribeText?.trim() && locale === "en" ? subscribeText.trim() : footer.subscribeCta;

  return (
    <section
      aria-labelledby="footer-newsletter-heading"
      className="mb-10 rounded-[24px] border border-footer-border bg-footer-panel p-6 shadow-card sm:p-8 lg:mb-12 lg:px-10 lg:py-8"
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
        <div className="flex items-start gap-4">
          <span
            aria-hidden="true"
            className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-[16px] border border-brand-red/20 bg-brand-red/10 text-brand-red sm:inline-flex"
          >
            <Mail className="h-5 w-5" />
          </span>
          <div className="min-w-0 space-y-1.5">
            <h2
              id="footer-newsletter-heading"
              className={cn(
                "font-heading text-xl font-bold text-footer-text sm:text-2xl",
                locale === "hi" ? "leading-[1.35]" : "leading-[1.2]"
              )}
            >
              {footer.newsletterHeading}
            </h2>
            <p className="max-w-xl font-sans text-sm leading-relaxed text-footer-muted sm:text-[15px]">
              {footer.newsletterBody}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="w-full space-y-2 lg:max-w-[460px] lg:shrink-0"
          noValidate
        >
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <label htmlFor="footer-newsletter-email" className="sr-only">
              {footer.emailAria}
            </label>
            <input
              id="footer-newsletter-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (status !== "idle") setStatus("idle");
                if (feedback) setFeedback("");
              }}
              placeholder={footer.emailPlaceholder}
              className="h-12 min-h-12 min-w-0 flex-1 rounded-pill border border-footer-border bg-bg px-4 text-sm text-footer-text placeholder:text-footer-muted/75 focus:border-brand-red focus:outline-none"
            />
            <button
              type="submit"
              disabled={status === "submitting"}
              className="btn-press btn-shine inline-flex h-12 min-h-12 shrink-0 items-center justify-center rounded-pill bg-brand-red px-6 py-2.5 font-heading text-sm font-bold whitespace-nowrap text-brand-white shadow-card transition-opacity hover:opacity-95 disabled:opacity-60"
            >
              {status === "submitting" ? footer.subscribing : resolvedSubscribeLabel}
            </button>
          </div>
          {feedback && (
            <p
              role="status"
              className={cn(
                "px-1 text-xs font-medium",
                status === "error" ? "text-brand-red" : "text-footer-hover"
              )}
            >
              {feedback}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}
