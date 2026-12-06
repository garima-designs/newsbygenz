import { cn } from "@/lib/utils";

interface FlashLinesProps {
  className?: string;
  outlined?: boolean;
}

/**
 * Three crimson diagonal comic flash lines (`aria-hidden`) used around About portraits and cards.
 */
export function FlashLines({ className, outlined = false }: FlashLinesProps) {
  return (
    <svg
      viewBox="0 0 54 48"
      fill="none"
      aria-hidden="true"
      className={cn("pointer-events-none select-none", className)}
    >
      {outlined && (
        <path
          d="M11 23L19 7M24 28L39 17M29 39L47 36"
          stroke="var(--brand-white)"
          strokeWidth="7.5"
          strokeLinecap="round"
        />
      )}
      <path
        d="M11 23L19 7M24 28L39 17M29 39L47 36"
        stroke="var(--brand-red)"
        strokeWidth="4.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
