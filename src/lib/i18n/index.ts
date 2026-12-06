// Server-only entry point (adds getLocale(), which needs next/headers).
// Client components should import from "@/lib/i18n/shared" directly.
import { cookies } from "next/headers";
import type { Locale } from "@/config/app";
import { LOCALE_COOKIE } from "./shared";

export * from "./shared";

export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  const value = store.get(LOCALE_COOKIE)?.value;
  return value === "ta" ? "ta" : "en";
}
