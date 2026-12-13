"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { getPillClassName } from "@/components/ui/Pill";
import { useLocale } from "@/i18n/context";
import { cn } from "@/lib/utils";

export type EnquiryCategoryOption =
  "general" | "contribution" | "press" | "correction" | "careers" | "partnership";

interface EnquiryFormProps {
  defaultCategory?: EnquiryCategoryOption;
  title?: string;
  description?: string;
  className?: string;
}

const COPY = {
  en: {
    name: "Full Name",
    namePlaceholder: "Aarav Verma",
    email: "Email Address",
    emailPlaceholder: "you@example.com",
    category: "Topic",
    subject: "Subject",
    subjectPlaceholder: "What is this about?",
    message: "Message",
    messagePlaceholder: "Share details, links, or tips clearly...",
    submit: "Send Message",
    sending: "Sending...",
    successTitle: "Message received by the Khabar Desk.",
    successBody: "Thank you for reaching out. Our editorial team reviews every submission.",
    sendAnother: "Send another message",
    validationError: "Please check all fields and try again.",
    networkError: "Network error while submitting your message. Please try again.",
    categories: {
      general: "General Enquiry",
      contribution: "News Tip / Story Pitch",
      press: "Press & Media",
      correction: "Editorial Correction",
      careers: "Careers & Fellowships",
      partnership: "Partnership",
    },
  },
  hi: {
    name: "पूरा नाम",
    namePlaceholder: "आरव वर्मा",
    email: "ईमेल पता",
    emailPlaceholder: "you@example.com",
    category: "विषय श्रेणी",
    subject: "विषय",
    subjectPlaceholder: "आपका संदेश किस बारे में है?",
    message: "संदेश",
    messagePlaceholder: "पूरी जानकारी, संदर्भ या न्यूज़ टिप लिखें...",
    submit: "संदेश भेजें",
    sending: "भेजा जा रहा है...",
    successTitle: "आपका संदेश न्यूज़ डेस्क को मिल गया है।",
    successBody: "संपर्क करने के लिए धन्यवाद। हमारी संपादकीय टीम हर संदेश की समीक्षा करती है।",
    sendAnother: "एक और संदेश भेजें",
    validationError: "कृपया सभी विवरण जांचें और पुनः प्रयास करें।",
    networkError: "संदेश भेजते समय नेटवर्क त्रुटि हुई। कृपया पुनः प्रयास करें।",
    categories: {
      general: "सामान्य पूछताछ",
      contribution: "न्यूज़ टिप / स्टोरी पिच",
      press: "प्रेस एवं मीडिया",
      correction: "संपादकीय सुधार",
      careers: "करियर व फ़ेलोशिप",
      partnership: "साझेदारी",
    },
  },
} as const;

export function EnquiryForm({
  defaultCategory = "general",
  title,
  description,
  className,
}: EnquiryFormProps) {
  const { locale } = useLocale();
  const t = COPY[locale];

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState<EnquiryCategoryOption>(defaultCategory);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          category,
          subject,
          message,
          website,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; accepted?: boolean };
      if (!res.ok) {
        setError(json.error || t.validationError);
        return;
      }

      setSubmitted(true);
      setName("");
      setEmail("");
      setSubject("");
      setMessage("");
      setWebsite("");
    } catch {
      setError(t.networkError);
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div
        className={cn(
          "rounded-[24px] border border-border bg-surface p-7 shadow-card sm:p-8 dark:bg-surface-glass dark:shadow-glass",
          className
        )}
      >
        <div className="flex flex-col items-start gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-blue/12 text-brand-blue">
            <CheckCircle2 className="h-6 w-6" />
          </span>
          <h2 className="font-heading text-2xl font-bold text-text">{t.successTitle}</h2>
          <p className="text-sm leading-relaxed text-muted">{t.successBody}</p>
          <button
            type="button"
            onClick={() => setSubmitted(false)}
            className={cn(getPillClassName("blue", "md", "mt-2 font-bold"))}
          >
            {t.sendAnother}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className={cn(
        "space-y-4 rounded-[24px] border border-border bg-surface p-6 shadow-card sm:p-8 dark:bg-surface-glass dark:shadow-glass",
        className
      )}
      noValidate={false}
    >
      {(title || description) && (
        <div className="space-y-1 pb-2">
          {title && <h2 className="font-heading text-2xl font-bold text-text">{title}</h2>}
          {description && <p className="text-sm text-muted">{description}</p>}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-brand-red/30 bg-brand-red/10 px-4 py-2.5 text-sm font-medium text-brand-red"
        >
          {error}
        </div>
      )}

      {/* Honeypot anti-spam field hidden from keyboard/assistive tech */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="enquiry-website">Website</label>
        <input
          id="enquiry-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="enquiry-name"
            className="mb-1.5 block text-xs font-bold text-muted uppercase"
          >
            {t.name}
          </label>
          <input
            id="enquiry-name"
            type="text"
            required
            minLength={2}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.namePlaceholder}
            className="w-full rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm text-text placeholder:text-muted focus:border-brand-blue focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="enquiry-email"
            className="mb-1.5 block text-xs font-bold text-muted uppercase"
          >
            {t.email}
          </label>
          <input
            id="enquiry-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t.emailPlaceholder}
            className="w-full rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm text-text placeholder:text-muted focus:border-brand-blue focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="enquiry-category"
            className="mb-1.5 block text-xs font-bold text-muted uppercase"
          >
            {t.category}
          </label>
          <select
            id="enquiry-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as EnquiryCategoryOption)}
            className="w-full rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm text-text focus:border-brand-blue focus:outline-none"
          >
            {(Object.keys(t.categories) as EnquiryCategoryOption[]).map((key) => (
              <option key={key} value={key}>
                {t.categories[key]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="enquiry-subject"
            className="mb-1.5 block text-xs font-bold text-muted uppercase"
          >
            {t.subject}
          </label>
          <input
            id="enquiry-subject"
            type="text"
            required
            minLength={4}
            maxLength={140}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={t.subjectPlaceholder}
            className="w-full rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm text-text placeholder:text-muted focus:border-brand-blue focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="enquiry-message"
          className="mb-1.5 block text-xs font-bold text-muted uppercase"
        >
          {t.message}
        </label>
        <textarea
          id="enquiry-message"
          required
          minLength={10}
          maxLength={2500}
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={t.messagePlaceholder}
          className="w-full rounded-xl border border-border bg-bg p-3.5 text-sm text-text placeholder:text-muted focus:border-brand-blue focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className={cn(
          getPillClassName("red", "md", "min-h-11 gap-2 px-6 font-bold"),
          "disabled:opacity-60"
        )}
      >
        <Send className="h-4 w-4" />
        {submitting ? t.sending : t.submit}
      </button>
    </form>
  );
}
