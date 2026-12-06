import Link from "next/link";
import { SectionTitle } from "@/components/ui/SectionTitle";

export interface FooterColumnLink {
  label: string;
  href: string;
}

interface FooterColumnProps {
  title: string;
  navAria: string;
  links: readonly FooterColumnLink[];
}

export function FooterColumn({ title, navAria, links }: FooterColumnProps) {
  return (
    <div className="space-y-4">
      <SectionTitle
        as="h2"
        variant="heading"
        title={title}
        headingClassName="text-[24px] lg:text-[28px] text-text"
        underlineClassName="h-[3.5px] w-14 mt-1.5"
      />
      <nav aria-label={navAria}>
        <ul className="space-y-0.5">
          {links.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="inline-flex min-h-11 items-center font-sans text-[15px] font-medium text-text/90 transition-colors hover:text-brand-red motion-reduce:transition-none md:min-h-8"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
