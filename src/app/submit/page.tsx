import Link from "next/link";
import { getSession } from "@/lib/auth";
import { listCategories, listVenues } from "@/lib/data/queries";
import { getDictionary, getLocale, pickLocalized } from "@/lib/i18n";
import SubmitForm from "@/components/SubmitForm";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Submit an event" };

export default async function SubmitPage() {
  const session = await getSession();
  const locale = await getLocale();
  const t = getDictionary(locale);

  if (!session) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-neutral-900">{t("submit.title")}</h1>
        <p className="mt-3 text-neutral-600">Sign in first — it's just an email/phone code, no password.</p>
        <Link href="/auth/login?returnTo=/submit" className="mt-6 inline-block rounded-full bg-emerald-800 px-6 py-3 font-semibold text-white">
          {t("nav.login")}
        </Link>
      </div>
    );
  }

  const categories = listCategories().map((c) => ({ slug: c.slug, label: pickLocalized(locale, c.name_en, c.name_ta) }));
  const venues = listVenues().map((v) => ({ id: v.id, name: pickLocalized(locale, v.name_en, v.name_ta) }));

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-bold text-neutral-900">{t("submit.title")}</h1>
      <p className="mt-1 text-neutral-600">
        {t("submit.underThreeMinutes")} Prefer email? <Link href="/email-in" className="underline">Forward it to us instead</Link>.
      </p>
      <SubmitForm categories={categories} venueNames={venues.map((v) => v.name)} t={{
        titleEn: t("submit.titleEn"), titleTa: t("submit.titleTa"),
        descriptionEn: t("submit.descriptionEn"), descriptionTa: t("submit.descriptionTa"),
        venue: t("submit.venue"), startDate: t("submit.startDate"), endDate: t("submit.endDate"),
        recurring: t("submit.recurring"), poster: t("submit.poster"), posterHint: t("submit.posterHint"),
        preview: t("submit.preview"), submit: t("submit.submit"),
      }} />
    </div>
  );
}
