import { Container } from "@/components/ui/Container";
import { FlashLines } from "@/components/ui/FlashLines";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { StickerImage } from "@/components/ui/StickerImage";
import type {
  AboutContent,
  AboutPortraitAssets,
  AboutValueId,
} from "@/features/about/about.content";
import { cn } from "@/lib/utils";

interface ValuesGridProps {
  values: AboutContent["values"];
  assets: AboutPortraitAssets;
}

const LIGHT_CARD_CLASSES: Record<AboutValueId, string> = {
  credible: "bg-about-bento-red text-on-brand border-transparent",
  curious: "bg-about-bento-ice text-about-bento-ink border-about-believe-border",
  "youth-first": "bg-about-bento-yellow text-about-bento-ink border-transparent",
  "no-cap": "bg-about-bento-ice text-about-bento-ink border-about-believe-border",
};

const LIGHT_ICON_TILE_CLASSES: Record<AboutValueId, string> = {
  credible: "bg-brand-white text-about-heading",
  curious: "bg-about-bento-tile text-about-heading",
  "youth-first": "bg-brand-white text-about-heading",
  "no-cap": "bg-about-bento-tile text-about-heading",
};

const DARK_BORDER_CLASSES: Record<AboutValueId, string> = {
  credible: "dark:border-b-brand-blue",
  curious: "dark:border-b-brand-red",
  "youth-first": "dark:border-b-brand-yellow",
  "no-cap": "dark:border-b-brand-red",
};

function ValueCardIcon({ id }: { id: AboutValueId }) {
  const shared = "h-7 w-7 shrink-0";

  switch (id) {
    case "credible":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <path
            d="M12 3L4.5 6.2V11.8C4.5 16.3 7.7 20.1 12 21.3C16.3 20.1 19.5 16.3 19.5 11.8V6.2L12 3Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9 12.2L11.1 14.3L15.4 10"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "curious":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <circle cx="10.5" cy="10.5" r="6.25" stroke="currentColor" strokeWidth="1.95" />
          <path
            d="M15.2 15.2L20 20"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      );
    case "youth-first":
      return (
        <svg viewBox="0 0 28 24" fill="none" aria-hidden="true" className={shared}>
          <circle cx="14" cy="7.5" r="2.75" stroke="currentColor" strokeWidth="1.85" />
          <path
            d="M9.5 18.5C9.5 15.7 11.5 13.7 14 13.7C16.5 13.7 18.5 15.7 18.5 18.5"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinecap="round"
          />
          <circle cx="7" cy="9.5" r="2.1" stroke="currentColor" strokeWidth="1.7" />
          <path
            d="M3.5 18.5C3.5 16.3 5 14.6 7 14.6"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <circle cx="21" cy="9.5" r="2.1" stroke="currentColor" strokeWidth="1.7" />
          <path
            d="M24.5 18.5C24.5 16.3 23 14.6 21 14.6"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );
    case "no-cap":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <path
            d="M13.2 2.8L5.5 13.4H11.6L10.6 21.2L18.5 10.6H12.4L13.2 2.8Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

/**
 * Our Values section switched purely via CSS/tokens:
 * - Light theme (`about-light-values.png`): asymmetric bento grid (tall left blue megaphone card + 2x2 colored tiles).
 * - Dark theme (`about-dark-infographic.png`): centered heading with red gradient lines + 4 dark glass cards.
 */
export function ValuesGrid({ values, assets }: ValuesGridProps) {
  return (
    <section aria-label={values.title} className="pb-16 sm:pb-24">
      <Container className="max-w-[1200px]">
        {/* Dark-only centered heading with tapered red side lines */}
        <div className="mb-8 hidden items-center justify-center gap-4 sm:gap-6 dark:flex">
          <span
            aria-hidden="true"
            className="h-[3px] w-14 rounded-full bg-gradient-to-l from-brand-red to-transparent sm:w-32"
          />
          <h2 className="shrink-0 text-center font-display text-[36px] leading-[1.05] text-text sm:text-[48px]">
            {values.title}
          </h2>
          <span
            aria-hidden="true"
            className="h-[3px] w-14 rounded-full bg-gradient-to-r from-brand-red to-transparent sm:w-32"
          />
        </div>

        {/* Light bento (left blue card + right 2x2) vs Dark 4-col glass row */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[0.95fr_2.05fr] dark:block">
          {/* Tall Blue Megaphone Bento Card (Light theme; accessible h2 always present in Light) */}
          <div className="relative flex min-h-[210px] items-end overflow-hidden rounded-[24px] bg-about-bento-blue p-6 text-on-brand sm:min-h-[240px] lg:h-full lg:min-h-[340px] lg:p-7 dark:hidden">
            <FlashLines className="absolute top-12 left-44 z-20 h-11 w-11 sm:top-14 sm:left-48 lg:top-16 lg:left-48" />
            <StickerImage
              src={assets["values-megaphone"]}
              alt={values.megaphoneAlt}
              width={334}
              height={436}
              loading="lazy"
              sizes="(max-width: 1023px) 180px, 220px"
              className="pointer-events-none absolute -bottom-3 -left-3 h-[195px] w-auto sm:h-[225px] lg:h-[290px]"
            />

            <div className="relative z-10 ml-auto max-w-[160px] text-left">
              <SectionTitle
                headingId="about-values-heading"
                title={values.title}
                headingClassName="text-[34px] leading-[0.96] text-on-brand sm:text-[40px] lg:text-[46px]"
                underlineClassName="mt-3 h-[5px] w-20"
              />
            </div>
          </div>

          {/* Four Value Cards */}
          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 dark:grid-cols-2 dark:gap-4 dark:sm:gap-5 dark:lg:grid-cols-4">
            {values.items.map((item) => {
              const id = item.id as AboutValueId;
              const isCredible = id === "credible";
              const showTopFlash = id === "curious" || id === "youth-first";

              return (
                <article
                  key={id}
                  className={cn(
                    "relative flex h-full items-start gap-4 overflow-hidden rounded-[24px] border p-5 transition-transform duration-200 hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-6",
                    "dark:flex-col dark:items-center dark:rounded-[20px] dark:border-b-[5px] dark:border-about-believe-border dark:bg-surface-glass dark:text-center dark:text-text dark:shadow-glass dark:backdrop-blur-glass",
                    LIGHT_CARD_CLASSES[id],
                    DARK_BORDER_CLASSES[id]
                  )}
                >
                  {showTopFlash && (
                    <FlashLines className="absolute top-3 right-3 h-7 w-7 dark:hidden" />
                  )}

                  {id === "no-cap" && (
                    <svg
                      viewBox="0 0 96 42"
                      fill="none"
                      aria-hidden="true"
                      className="pointer-events-none absolute right-2 bottom-2 h-8 w-20 text-about-squiggle dark:hidden"
                    >
                      <path
                        d="M6 34C22 10 30 34 46 16C58 2 62 28 88 14"
                        stroke="currentColor"
                        strokeWidth="6.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}

                  <span
                    className={cn(
                      "inline-flex h-13 w-13 shrink-0 items-center justify-center rounded-[14px] dark:h-auto dark:w-auto dark:bg-transparent dark:text-about-badge",
                      LIGHT_ICON_TILE_CLASSES[id]
                    )}
                  >
                    <ValueCardIcon id={id} />
                  </span>

                  <div className="relative z-10 min-w-0 dark:mt-1">
                    <h3
                      className={cn(
                        "font-display text-[24px] leading-[1.08] sm:text-[27px] dark:text-text",
                        isCredible ? "text-on-brand" : "text-about-bento-ink"
                      )}
                    >
                      {item.title}
                    </h3>
                    <p
                      className={cn(
                        "mt-1.5 font-sans text-[14px] leading-[1.45] sm:text-[15px] dark:text-text/85",
                        isCredible ? "text-on-brand/95" : "text-about-bento-ink/85"
                      )}
                    >
                      {item.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </Container>
    </section>
  );
}
