import Link from "next/link";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { getPillClassName } from "@/components/ui/Pill";
import { SectionTitle } from "@/components/ui/SectionTitle";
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

  return (
    <div className="bg-bg py-8 text-text md:py-14">
      <Container className="max-w-[960px]">
        <Breadcrumbs items={[{ label: copy.breadcrumb }]} separator=">" actionVariant="outlined" />

        <article className="mt-8 rounded-[24px] border border-border bg-surface p-7 shadow-card sm:p-10 dark:bg-surface-glass dark:shadow-glass">
          <SectionTitle
            as="h1"
            variant="display"
            title={copy.title}
            headingClassName="text-[40px] sm:text-[52px]"
            underlineClassName="w-16 h-[5px]"
          />

          <p className="mt-6 font-heading text-lg leading-relaxed font-semibold text-text sm:text-xl">
            {copy.lead}
          </p>
          <p className="mt-4 font-sans text-base leading-relaxed text-muted">{copy.body}</p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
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
          <div className="mt-8">
            <EnquiryForm
              defaultCategory="contribution"
              title={locale === "hi" ? "सीधे न्यूज़ टिप या पिच भेजें" : "Submit a Tip or Pitch"}
              description={
                locale === "hi"
                  ? "आपकी जानकारी गोपनीयता के साथ संपादकीय डेस्क तक पहुंचती है।"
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
        <div className="bg-bg py-12 text-text">
          <Container className="max-w-[960px]">
            <h1 className="font-display text-4xl">{enCopy.title}</h1>
          </Container>
        </div>
      }
    >
      <EditorialInfoBody pageKey={pageKey} />
    </Suspense>
  );
}
