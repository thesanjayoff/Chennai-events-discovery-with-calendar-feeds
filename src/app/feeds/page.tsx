import Link from "next/link";
import { listCategories, listNeighbourhoods, listActiveSeasons, listVenues, listOrganizers } from "@/lib/data/queries";
import { getDictionary, getLocale, pickLocalized } from "@/lib/i18n";
import { APP_CONFIG } from "@/config/app";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Calendar feeds" };

function FeedChip({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="rounded-full border border-neutral-300 px-3 py-1.5 text-sm text-neutral-700 hover:border-emerald-700 hover:text-emerald-800">
      {label}
    </Link>
  );
}

export default async function FeedsIndexPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const categories = listCategories();
  const neighbourhoods = listNeighbourhoods();
  const seasons = listActiveSeasons();
  const venues = listVenues().slice(0, 12);
  const organizers = listOrganizers().slice(0, 12);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold text-neutral-900">{t("feeds.title")}</h1>
      <p className="mt-2 text-neutral-600">{t("feeds.subtitle")}</p>
      <p className="mt-2 text-sm text-neutral-500">
        Every feed below is available as .ics (for Google/Apple/Outlook/Thunderbird), .json, and .rss — just change
        the extension. Want something more specific?{" "}
        <Link href="/search" className="text-emerald-700 underline">Build a custom filter feed</Link>.
      </p>

      <section className="mt-8">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">{t("feeds.byCategory")}</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {categories.map((c) => (
            <FeedChip key={c.id} href={`/feeds/category/${c.slug}.ics`} label={pickLocalized(locale, c.name_en, c.name_ta)} />
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">{t("feeds.byNeighbourhood")}</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {neighbourhoods.map((n) => (
            <FeedChip key={n.id} href={`/feeds/neighbourhood/${n.slug}.ics`} label={pickLocalized(locale, n.name_en, n.name_ta)} />
          ))}
        </div>
      </section>

      {seasons.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">{t("feeds.bySeason")}</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {seasons.map((s) => (
              <FeedChip key={s.id} href={`/feeds/season/${s.slug}.ics`} label={pickLocalized(locale, s.name_en, s.name_ta)} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-8">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">{t("feeds.byVenue")}</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {venues.map((v) => (
            <FeedChip key={v.id} href={`/feeds/venue/${v.id}.ics`} label={pickLocalized(locale, v.name_en, v.name_ta)} />
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">{t("feeds.byOrganizer")}</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {organizers.map((o) => (
            <FeedChip key={o.id} href={`/feeds/organizer/${o.id}.ics`} label={pickLocalized(locale, o.name_en, o.name_ta)} />
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Everything</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <FeedChip href="/feeds/all/everything.ics" label="All upcoming events (.ics)" />
          <FeedChip href="/feeds/all/everything.json" label="All upcoming events (.json)" />
          <FeedChip href="/feeds/all/everything.rss" label="All upcoming events (.rss)" />
        </div>
      </section>

      <p className="mt-10 text-xs text-neutral-400">
        Feed base URL: {APP_CONFIG.siteUrl}/feeds/… · Documented publicly at{" "}
        <Link href="/about#api" className="underline">/about#api</Link>.
      </p>
    </div>
  );
}
