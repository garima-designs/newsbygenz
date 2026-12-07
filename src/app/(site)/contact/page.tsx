import type { Metadata } from "next";
import { Mail, MessageSquareText, Newspaper } from "lucide-react";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { EnquiryForm } from "@/features/contact/EnquiryForm";
import { getRequestLocale } from "@/i18n/server";
import { SITE_CONFIG } from "@/lib/site.config";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Reach the Khabar By GenZ newsroom with story tips, pitches, corrections, press queries, or partnership proposals.",
};

async function ContactPageBody() {
  const locale = await getRequestLocale();
  const isHi = locale === "hi";

  return (
    <div className="bg-bg py-8 text-text md:py-14">
      <Container className="max-w-[1120px]">
        <Breadcrumbs
          items={[{ label: isHi ? "संपर्क करें" : "Contact Us" }]}
          separator=">"
          actionVariant="outlined"
        />

        <div className="mt-8 grid gap-8 lg:grid-cols-[0.95fr_1.35fr] lg:items-start">
          <div className="space-y-6 rounded-[24px] border border-border bg-surface p-7 shadow-card dark:bg-surface-glass dark:shadow-glass">
            <SectionTitle
              as="h1"
              variant="display"
              title={isHi ? "संपर्क करें" : "Contact Us"}
              headingClassName="text-[40px] sm:text-[50px]"
              underlineClassName="w-16 h-[5px]"
            />

            <p className="font-heading text-lg font-semibold text-text">
              {isHi
                ? "खबर बाय GenZ न्यूज़़रूम से सीधे जुड़ें।"
                : "Pitch a story, flag a correction, or connect with the Khabar By GenZ desk."}
            </p>

            <p className="text-sm leading-relaxed text-muted">
              {isHi
                ? "हमारी संपादकीय टीम हर सुझाव, ग्राउंड रिपोर्ट और पाठक प्रतिक्रिया को गंभीरता से पढ़ती है।"
                : "Whether you are sharing a verified civic tip, applying for a youth beat fellowship, or reaching out from a campus desk, drop us a note below."}
            </p>

            <div className="space-y-3 border-t border-border pt-5 text-sm">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-blue/10 text-brand-blue">
                  <Mail className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-bold text-text">{isHi ? "संपादकीय ईमेल" : "Newsroom Email"}</p>
                  <a
                    href={`mailto:${SITE_CONFIG.contactEmail}`}
                    className="text-brand-blue hover:underline"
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
                  <p className="font-bold text-text">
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
                  <p className="font-bold text-text">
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
        <div className="bg-bg py-12 text-text">
          <Container className="max-w-[1120px]">
            <h1 className="font-display text-4xl">Contact Us</h1>
          </Container>
        </div>
      }
    >
      <ContactPageBody />
    </Suspense>
  );
}
