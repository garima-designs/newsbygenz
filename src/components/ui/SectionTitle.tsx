import { cn } from "@/lib/utils";

interface SectionTitleProps {
  title: string;
  headingId?: string;
  as?: "h1" | "h2" | "h3";
  variant?: "display" | "heading";
  align?: "left" | "center";
  className?: string;
  headingClassName?: string;
  underlineClassName?: string;
}

/**
 * Reusable section heading with crisp crimson underline bar used across Footer and About sections.
 */
export function SectionTitle({
  title,
  headingId,
  as: Heading = "h2",
  variant = "display",
  align = "left",
  className,
  headingClassName,
  underlineClassName,
}: SectionTitleProps) {
  const isCentered = align === "center";

  return (
    <div className={cn(isCentered && "flex flex-col items-center text-center", className)}>
      <Heading
        id={headingId}
        className={cn(
          variant === "display"
            ? "font-display leading-[1.02]"
            : "font-heading text-2xl font-bold tracking-tight",
          !headingClassName?.includes("text-") && "text-text",
          headingClassName
        )}
      >
        {title}
      </Heading>
      <span
        aria-hidden="true"
        className={cn(
          "mt-2 block h-1 w-14 rounded-full bg-brand-red",
          isCentered && "mx-auto",
          underlineClassName
        )}
      />
    </div>
  );
}
