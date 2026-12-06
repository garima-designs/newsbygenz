import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

interface FooterBrandProps {
  homeAria: string;
  description: string;
}

export function FooterBrand({ homeAria, description }: FooterBrandProps) {
  return (
    <div className="space-y-4">
      <Link
        href="/"
        aria-label={homeAria}
        className="inline-flex min-h-11 items-center rounded-[16px] bg-brand-white px-4 py-3 shadow-card"
      >
        <Logo variant="primary" width={204} />
      </Link>
      <p className="max-w-xs font-sans text-sm leading-relaxed text-footer-muted sm:text-[15px]">
        {description}
      </p>
    </div>
  );
}
