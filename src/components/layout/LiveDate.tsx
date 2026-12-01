"use client";

import { useSyncExternalStore } from "react";
import { cn, formatHeaderDate } from "@/lib/utils";

const emptySubscribe = () => () => {};

interface LiveDateProps {
  className?: string;
}

export function LiveDate({ className }: LiveDateProps) {
  const formatted = useSyncExternalStore(
    emptySubscribe,
    () => formatHeaderDate(new Date()),
    () => ""
  );

  return (
    <time
      dateTime={formatted || undefined}
      className={cn(
        "inline-block min-w-[5.25rem] text-xs font-medium whitespace-nowrap text-text md:text-sm",
        className
      )}
    >
      {formatted ? (
        formatted
      ) : (
        <span
          aria-hidden="true"
          className="inline-block h-3.5 w-20 rounded-pill bg-border align-middle"
        />
      )}
    </time>
  );
}
