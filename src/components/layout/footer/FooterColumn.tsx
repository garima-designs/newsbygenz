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
    <div className="space-y-3">
      <h2 className="font-heading text-sm font-bold tracking-[0.06em] text-footer-text uppercase">
        {title}
      </h2>
      <nav aria-label={navAria}>
        <ul className="space-y-1">
          {links.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="link-underline inline-flex min-h-10 items-center py-1 font-sans text-[15px] leading-[1.55] font-medium text-footer-muted transition-colors hover:text-footer-hover motion-reduce:transition-none md:min-h-8 md:py-0.5"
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
