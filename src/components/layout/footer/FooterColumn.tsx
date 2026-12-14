import Link from "next/link";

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
    <div className="min-w-0 space-y-3.5">
      <div>
        <h2 className="font-heading text-sm font-bold tracking-[0.06em] text-footer-text uppercase">
          {title}
        </h2>
        <span aria-hidden="true" className="mt-1.5 block h-[2px] w-7 rounded-full bg-brand-red" />
      </div>
      <nav aria-label={navAria}>
        <ul className="space-y-1">
          {links.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="link-underline inline-flex min-h-9 items-center py-1 font-sans text-[14px] leading-[1.5] font-medium text-footer-muted transition-colors hover:text-footer-hover motion-reduce:transition-none sm:text-[15px] md:min-h-8 md:py-0.5"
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
