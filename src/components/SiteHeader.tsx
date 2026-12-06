import Link from "next/link";
import { getDictionary } from "@/lib/i18n";
import type { Locale } from "@/config/app";
import { APP_NAME } from "@/config/app";
import LocaleSwitcher from "./LocaleSwitcher";

export default function SiteHeader({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  return (
    <header className="sticky top-0 z-30 bg-emerald-900 text-white shadow-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-semibold text-lg">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-xl" aria-hidden>
            ந
          </span>
          {APP_NAME}
        </Link>
        <nav className="hidden items-center gap-5 text-sm font-medium md:flex">
          <Link href="/search" className="hover:underline">{t("nav.search")}</Link>
          <Link href="/map" className="hover:underline">{t("nav.map")}</Link>
          <Link href="/feeds" className="hover:underline">{t("nav.feeds")}</Link>
          <Link href="/submit" className="hover:underline">{t("nav.submit")}</Link>
          <Link href="/dashboard" className="hover:underline">{t("nav.organizerDashboard")}</Link>
          <Link href="/about" className="hover:underline">{t("nav.about")}</Link>
        </nav>
        <div className="flex items-center gap-2">
          <LocaleSwitcher current={locale} label={t("nav.language")} />
          <Link
            href="/submit"
            className="rounded-full bg-amber-400 px-3 py-1.5 text-sm font-semibold text-emerald-950 hover:bg-amber-300 md:hidden"
          >
            {t("nav.submit")}
          </Link>
        </div>
      </div>
      <nav className="flex gap-4 overflow-x-auto border-t border-white/10 px-4 py-2 text-sm md:hidden">
        <Link href="/search" className="whitespace-nowrap">{t("nav.search")}</Link>
        <Link href="/map" className="whitespace-nowrap">{t("nav.map")}</Link>
        <Link href="/feeds" className="whitespace-nowrap">{t("nav.feeds")}</Link>
        <Link href="/about" className="whitespace-nowrap">{t("nav.about")}</Link>
      </nav>
    </header>
  );
}
