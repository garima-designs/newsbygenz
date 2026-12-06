import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

interface FooterBrandProps {
  homeAria: string;
  description: string;
}

export function FooterBrand({ homeAria, description }: FooterBrandProps) {
  return (
    <div className="space-y-4">
      <Link href="/" aria-label={homeAria} className="inline-flex min-h-11 items-center">
        <Logo variant="primary" width={220} darkSurface="glow" />
      </Link>
      <p className="max-w-xs font-sans text-sm leading-relaxed text-text/90 sm:text-[15px]">
        {description}
      </p>
    </div>
  );
}
