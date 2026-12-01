export { formatReadTime } from "./formatters";

const BASE_DISPLAY_REGEX =
  /(?:^|\s)(?:hidden|block|inline-block|inline|flex|inline-flex|grid|inline-grid|table)(?=\s|$)/;

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

/**
 * Prepends `defaultDisplay` unless `className` already declares an unprefixed
 * CSS display utility (such as `hidden`, `flex`, or `inline-block`), preventing
 * Tailwind cascade conflicts when callers hide components responsively.
 */
export function withDefaultDisplay(defaultDisplay: string, className?: string): string {
  if (className && BASE_DISPLAY_REGEX.test(className)) {
    return className;
  }
  return cn(defaultDisplay, className);
}

export function formatHeaderDate(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "Asia/Kolkata",
  }).formatToParts(date);

  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";

  return `${weekday}, ${month} ${day}`.trim();
}
