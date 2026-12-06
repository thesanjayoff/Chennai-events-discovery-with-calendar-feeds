// Client-safe i18n helpers (no next/headers import, so client components can use these directly).
import en from "./dictionaries/en.json";
import ta from "./dictionaries/ta.json";
import type { Locale } from "@/config/app";

const dictionaries = { en, ta } as const;
export const LOCALE_COOKIE = "nigazhvu_locale";

export type DictKey = keyof typeof en;

export function getDictionary(locale: Locale) {
  const dict = dictionaries[locale] ?? dictionaries.en;
  return (key: DictKey, fallback?: string): string => {
    return (dict as Record<string, string>)[key] ?? (en as Record<string, string>)[key] ?? fallback ?? key;
  };
}

/** Picks the field matching the locale, falling back to English, then Tamil. */
export function pickLocalized(
  locale: Locale,
  en_: string | null | undefined,
  ta_: string | null | undefined
): string {
  if (locale === "ta") return ta_ || en_ || "";
  return en_ || ta_ || "";
}
