import type { Locale } from "@/i18n/config";
import enMessages from "./en.json";
import hiMessages from "./hi.json";

export type Messages = typeof enMessages;

const warnedKeys = new Set<string>();

function createFallbackProxy<T extends Record<string, unknown>>(
  primary: T,
  fallback: T,
  prefix = ""
): T {
  return new Proxy(primary, {
    get(target, prop, receiver) {
      if (typeof prop !== "string") {
        return Reflect.get(target, prop, receiver);
      }
      const path = prefix ? `${prefix}.${prop}` : prop;
      const val = (target as Record<string, unknown>)[prop];
      const fb = (fallback as Record<string, unknown>)[prop];

      if (val === undefined || val === null || val === "") {
        if (fb !== undefined && process.env.NODE_ENV === "development" && !warnedKeys.has(path)) {
          warnedKeys.add(path);
          console.warn(`[i18n] Missing or empty Hindi key "${path}", falling back to English.`);
        }
        return fb;
      }

      if (
        typeof val === "object" &&
        !Array.isArray(val) &&
        typeof fb === "object" &&
        fb !== null &&
        !Array.isArray(fb)
      ) {
        return createFallbackProxy(
          val as Record<string, unknown>,
          fb as Record<string, unknown>,
          path
        );
      }

      return val;
    },
  });
}

const validatedHiMessages: Messages = createFallbackProxy(
  hiMessages as Record<string, unknown>,
  enMessages as Record<string, unknown>
) as Messages;

const MESSAGES_BY_LOCALE: Record<Locale, Messages> = {
  en: enMessages,
  hi: validatedHiMessages,
};

export function getMessages(locale: Locale): Messages {
  return MESSAGES_BY_LOCALE[locale] ?? enMessages;
}

export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in values ? String(values[key]) : `{${key}}`
  );
}
