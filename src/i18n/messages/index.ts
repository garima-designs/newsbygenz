import type { Locale } from "@/i18n/config";
import enMessages from "./en.json";
import hiMessages from "./hi.json";

export type Messages = typeof enMessages;

const validatedHiMessages: Messages = hiMessages;

const MESSAGES_BY_LOCALE: Record<Locale, Messages> = {
  en: enMessages,
  hi: validatedHiMessages,
};

export function getMessages(locale: Locale): Messages {
  return MESSAGES_BY_LOCALE[locale];
}

export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in values ? String(values[key]) : `{${key}}`
  );
}
