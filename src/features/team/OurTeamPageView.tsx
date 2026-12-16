import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageIntroHeader } from "@/components/layout/PageIntroHeader";
import { AuthorAvatar } from "@/components/ui/AuthorAvatar";
import { Container } from "@/components/ui/Container";
import { getPillClassName } from "@/components/ui/Pill";
import { ProfileSocialLinks } from "@/components/ui/ProfileSocialLinks";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import type { ApprovedTeamMemberDto } from "@/server/repositories/mongoArticles.repository";

interface OurTeamPageViewProps {
  locale: Locale;
  members: readonly ApprovedTeamMemberDto[];
}

export function OurTeamPageView({ locale, members }: OurTeamPageViewProps) {
  const isHi = locale === "hi";
  const messages = getMessages(locale);
  const copy = messages.staticPages.staff;

  return (
    <div className="bg-bg pt-6 pb-16 text-text md:pt-8">
      <Container>
        <PageIntroHeader
          breadcrumbs={[{ label: copy.breadcrumb }]}
          title={copy.title}
          description={copy.lead}
          isHindi={isHi}
        />

        <p className="mt-6 max-w-3xl font-sans text-base leading-relaxed text-[var(--text-body)]">
          {copy.body}
        </p>

        <section aria-labelledby="team-grid-heading" className="mt-10">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="team-grid-heading" className="text-section-title text-[var(--heading)]">
                {isHi ? "संपादकीय टीम" : "Editorial Team"}
              </h2>
              <span
                aria-hidden="true"
                className="mt-1.5 block h-1 w-14 rounded-full bg-brand-red"
              />
            </div>
            <span className="inline-flex items-center rounded-pill border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              {members.length}{" "}
              {isHi ? "पत्रकार" : members.length === 1 ? "journalist" : "journalists"}
            </span>
          </div>

          <div className="grid auto-rows-fr grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {members.map((member) => {
              const displayName = isHi ? member.nameHi?.trim() || member.name : member.name;
              const bioExcerpt = isHi
                ? member.bioHi?.trim() || member.bio?.trim()
                : member.bio?.trim();

              return (
                <article
                  key={member.slug}
                  className="flex h-full flex-col rounded-[var(--radius-card)] border border-border bg-surface p-5 shadow-card transition-[background-color,border-color,box-shadow] duration-200 hover:border-border-strong hover:bg-[var(--surface-card-hover)] dark:bg-surface-glass"
                >
                  <div className="flex items-center gap-4">
                    <Link
                      href={`/author/${member.slug}`}
                      aria-label={displayName}
                      className="shrink-0 rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      <AuthorAvatar src={member.avatar} name={displayName} size="lg" />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-heading text-lg leading-snug font-bold text-[var(--heading)]">
                        <Link
                          href={`/author/${member.slug}`}
                          className="transition-colors hover:text-brand-red focus-visible:underline focus-visible:outline-none"
                        >
                          {displayName}
                        </Link>
                      </h3>
                      <p className="mt-0.5 text-xs font-semibold text-brand-red">Khabar By GenZ</p>
                    </div>
                  </div>

                  {bioExcerpt && (
                    <p className="mt-4 line-clamp-3 flex-1 font-sans text-sm leading-relaxed text-[var(--text-secondary)]">
                      {bioExcerpt}
                    </p>
                  )}

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--divider)] pt-4">
                    <ProfileSocialLinks
                      name={displayName}
                      socials={member.socials}
                      publicEmail={member.publicEmail}
                    />
                    <Link
                      href={`/author/${member.slug}`}
                      className="ml-auto inline-flex min-h-9 items-center gap-1 font-heading text-xs font-bold text-link transition-colors hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      <span>{isHi ? "प्रोफ़ाइल देखें" : "View Profile"}</span>
                      <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-[var(--divider)] pt-6">
          <Link href="/contact" className={getPillClassName("red", "md", "min-h-11 font-bold")}>
            {isHi ? "संपादकीय डेस्क से संपर्क करें" : "Contact Newsroom"}
          </Link>
          <Link href="/" className={getPillClassName("blue", "md", "min-h-11 font-bold")}>
            {messages.nav.backToHome}
          </Link>
        </div>
      </Container>
    </div>
  );
}
