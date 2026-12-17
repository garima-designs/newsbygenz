import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { OurTeamPageView } from "@/features/team/OurTeamPageView";
import { getMessages } from "@/i18n/messages";
import { getRequestLocale } from "@/i18n/server";
import { buildStaticPageMetadata, resolveMetadataLocale } from "@/lib/seo";
import { getCachedApprovedTeamMembers } from "@/services/cachedContent";

const enCopy = getMessages("en").staticPages.staff;

interface OurTeamPageProps {
  searchParams?: Promise<{ lang?: string }>;
}

export async function generateMetadata({ searchParams }: OurTeamPageProps): Promise<Metadata> {
  const resolved = searchParams ? await searchParams : {};
  const lang = resolveMetadataLocale(resolved.lang);
  const copy = getMessages(lang).staticPages.staff;
  return buildStaticPageMetadata({
    pathname: "/our-team",
    title: copy.metaTitle,
    description: copy.metaDescription,
    lang,
  });
}

async function OurTeamDirectoryBody() {
  const [locale, members] = await Promise.all([getRequestLocale(), getCachedApprovedTeamMembers()]);

  return <OurTeamPageView locale={locale} members={members} />;
}

export default function OurTeamPage() {
  return (
    <Suspense
      fallback={
        <Container className="pt-6 pb-16 md:pt-8">
          <h1 className="font-display text-[36px] leading-[1.05] text-[var(--heading)] sm:text-[46px] lg:text-[52px]">
            {enCopy.title}
          </h1>
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[1, 2, 3, 4, 5, 6, 7].map((slot) => (
              <div key={slot} className="skeleton-shimmer h-56 rounded-[var(--radius-card)]" />
            ))}
          </div>
        </Container>
      }
    >
      <OurTeamDirectoryBody />
    </Suspense>
  );
}
