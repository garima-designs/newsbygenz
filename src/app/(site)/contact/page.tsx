import type { Metadata } from "next";
import { Mail, MessageSquareText, Newspaper } from "lucide-react";
import { Suspense } from "react";
import { PageIntroHeader } from "@/components/layout/PageIntroHeader";
import { Container } from "@/components/ui/Container";
import { EnquiryForm } from "@/features/contact/EnquiryForm";
import { getRequestLocale } from "@/i18n/server";
import { buildStaticPageMetadata, resolveMetadataLocale } from "@/lib/seo";
import { SITE_CONFIG } from "@/lib/site.config";

interface ContactPageProps {
  searchParams?: Promise<{ lang?: string }>;
}

export async function generateMetadata({ searchParams }: ContactPageProps): Promise<Metadata> {
  const resolved = searchParams ? await searchParams : {};
  const lang = resolveMetadataLocale(resolved.lang);
  return buildStaticPageMetadata({
    pathname: "/contact",
    title: lang === "hi" ? "संपर्क करें" : "Contact Us",
    description:
      lang === "hi"
        ? "खबर बाय GenZ न्यूज़़रूम से स्टोरी टिप, पिच, सुधार या साझेदारी प्रस्तावों के लिए सीधे संपर्क करें।"
        : "Reach the Khabar By GenZ newsroom with story tips, pitches, corrections, press queries, or partnership proposals.",
    lang,
  });
}

async function ContactPageBody() {
  const locale = await getRequestLocale();
  const isHi = locale === "hi";

  return (
    <div className="bg-bg pt-6 pb-16 text-text md:pt-8">
      <Container>
        <PageIntroHeader
          breadcrumbs={[{ label: isHi ? "संपर्क करें" : "Contact Us" }]}
          title={isHi ? "संपर्क करें" : "Contact Us"}
          description={
            isHi
              ? "खबर बाय GenZ न्यूज़़रूम से सीधे जुड़ें।"
              : "Pitch a story, flag a correction, or connect with the Khabar By GenZ desk."
          }
          isHindi={isHi}
        />

        <div className="mt-8 grid gap-8 lg:grid-cols-[0.9fr_1.35fr] lg:items-start">
          <div className="space-y-5 rounded-[24px] border border-border bg-surface p-6 shadow-card sm:p-7 dark:bg-surface-glass dark:shadow-glass">
            <p className="text-sm leading-relaxed text-[var(--text-body)]">
              {isHi
                ? "हमारी संपादकीय टीम हर सुझाव, ग्राउंड रिपोर्ट और पाठक प्रतिक्रिया को गंभीरता से पढ़ती है।"
                : "Whether you are sharing a verified civic tip, applying for a youth beat fellowship, or reaching out from a campus desk, drop us a note below."}
            </p>

            <div className="space-y-4 border-t border-[var(--divider)] pt-5 text-sm">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-blue/10 text-brand-blue">
                  <Mail className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-bold text-[var(--heading)]">
                    {isHi ? "संपादकीय ईमेल" : "Newsroom Email"}
                  </p>
                  <a
                    href={`mailto:${SITE_CONFIG.contactEmail}`}
                    className="text-link hover:underline"
                  >
                    {SITE_CONFIG.contactEmail}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-red/10 text-brand-red">
                  <Newspaper className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-bold text-[var(--heading)]">
                    {isHi ? "सुधार व तथ्य-जांच" : "Corrections Policy"}
                  </p>
                  <p className="text-xs text-muted">
                    {isHi
                      ? "यदि किसी रिपोर्ट में तथ्य सुधार की आवश्यकता हो तो लिंक सहित लिखें।"
                      : "Flag any factual error with supporting documentation — we update transparently."}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-blue/10 text-brand-blue">
                  <MessageSquareText className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-bold text-[var(--heading)]">
                    {isHi ? "प्रतिक्रिया समय" : "Response Window"}
                  </p>
                  <p className="text-xs text-muted">
                    {isHi
                      ? "आमतौर पर 24–48 कार्य घंटों के भीतर जवाब दिया जाता है।"
                      : "Our editors review new inbox submissions within 24–48 business hours."}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <EnquiryForm
            defaultCategory="general"
            title={isHi ? "संदेश भेजें" : "Send an Enquiry"}
            description={
              isHi
                ? "सभी फ़ील्ड भरें — आपका संदेश सीधे हमारे संपादकीय डैशबोर्ड तक पहुंचेगा।"
                : "All submissions go straight to our editorial review queue."
            }
          />
        </div>
      </Container>
    </div>
  );
}

export default function ContactPage() {
  return (
    <Suspense
      fallback={
        <div className="bg-bg pt-6 pb-16 text-text md:pt-8">
          <Container>
            <div className="skeleton-shimmer h-10 w-48 rounded-pill" />
            <div className="mt-8 grid gap-8 lg:grid-cols-[0.9fr_1.35fr]">
              <div className="skeleton-shimmer h-64 rounded-[24px]" />
              <div className="skeleton-shimmer h-96 rounded-[24px]" />
            </div>
          </Container>
        </div>
      }
    >
      <ContactPageBody />
    </Suspense>
  );
}
