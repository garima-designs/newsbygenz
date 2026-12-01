"use client";

import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";

interface TokenValueProps {
  cssVar: string;
}

export function TokenValue({ cssVar }: TokenValueProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const { resolvedTheme } = useTheme();
  const [value, setValue] = useState<string>("—");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const frame = requestAnimationFrame(() => {
      const computed = getComputedStyle(el).getPropertyValue(cssVar).trim();
      setValue(computed || "—");
    });
    return () => cancelAnimationFrame(frame);
  }, [cssVar, resolvedTheme]);

  return (
    <span ref={ref} className="block truncate font-mono text-xs text-text">
      {value}
    </span>
  );
}
