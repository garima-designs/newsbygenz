import Link from "next/link";
import { Suspense } from "react";
import { PageIntroHeader } from "@/components/layout/PageIntroHeader";
import { Container } from "@/components/ui/Container";
import { getPillClassName } from "@/components/ui/Pill";
import { EnquiryForm } from "@/features/contact/EnquiryForm";
import { getMessages } from "@/i18n/messages";
import { getRequestLocale } from "@/i18n/server";
import { SITE_CONFIG } from "@/lib/site.config";

export type StaticPageKey = "tips" | "staff" | "careers" | "privacy" | "terms";

async function EditorialInfoBody({ pageKey }: { pageKey: StaticPageKey }) {
  const locale = await getRequestLocale();
  const messages = getMessages(locale);
  const copy = messages.staticPages[pageKey];
  const emailCta = "emailCta" in copy ? copy.emailCta : undefined;
  const isLegalDoc = pageKey === "privacy" || pageKey === "terms";

  return (
    <div className="bg-bg pt-6 pb-16 text-text md:pt-8">
      <Container>
        <PageIntroHeader
          breadcrumbs={[{ label: copy.breadcrumb }]}
          title={copy.title}
          description={copy.lead}
          isHindi={locale === "hi"}
        />

        <article
          className={
            isLegalDoc
              ? "mt-8 max-w-3xl space-y-6 font-sans text-[17px] leading-[1.8] text-[var(--text-body)]"
              : "mt-8 max-w-4xl space-y-6 rounded-[24px] border border-border bg-surface p-6 shadow-card sm:p-9 dark:bg-surface-glass dark:shadow-glass"
          }
        >
          <p className="font-sans text-base leading-[1.8] text-[var(--text-body)] sm:text-[17px]">
            {copy.body}
          </p>

          <div className="flex flex-wrap items-center gap-3 border-t border-[var(--divider)] pt-5">
            {emailCta && (
              <a
                href={`mailto:${SITE_CONFIG.contactEmail}?subject=${encodeURIComponent(`${copy.title} — ${SITE_CONFIG.name}`)}`}
                className={getPillClassName("red", "md", "min-h-11 font-bold")}
              >
                {emailCta} ({SITE_CONFIG.contactEmail})
              </a>
            )}
            <Link href="/" className={getPillClassName("blue", "md", "min-h-11 font-bold")}>
              {messages.nav.backToHome}
            </Link>
          </div>
        </article>

        {pageKey === "tips" && (
          <div className="mt-8 max-w-4xl">
            <EnquiryForm
              defaultCategory="contribution"
              title={locale === "hi" ? "सीधे न्यूज़ टिप या पिच भेजें" : "Submit a Tip or Pitch"}
              description={
                locale === "hi"
                  ? "अपने शहर या परिसर से सत्यापित जानकारी हमारे संपादकीय डेस्क तक पहुंचाएं।"
                  : "Send newsroom tips, campus leads, or story pitches directly to our editorial desk."
              }
            />
          </div>
        )}
      </Container>
    </div>
  );
}

/**
 * Shared Server Component wrapper for branded editorial info pages (`/tips`, `/staff`, `/careers`, `/privacy`, `/terms`).
 */
export function EditorialInfoPage({ pageKey }: { pageKey: StaticPageKey }) {
  const enCopy = getMessages("en").staticPages[pageKey];

  return (
    <Suspense
      fallback={
        <div className="bg-bg pt-6 pb-16 text-text md:pt-8">
          <Container>
            <h1 className="font-display text-[36px] leading-[1.05] text-[var(--heading)] sm:text-[46px] lg:text-[52px]">
              {enCopy.title}
            </h1>
            <div className="skeleton-shimmer mt-6 h-52 max-w-3xl rounded-card border border-border" />
          </Container>
        </div>
      }
    >
      <EditorialInfoBody pageKey={pageKey} />
    </Suspense>
  );
}
