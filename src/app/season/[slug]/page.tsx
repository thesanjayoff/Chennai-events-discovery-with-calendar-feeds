import { notFound } from "next/navigation";
import Link from "next/link";
import { getSeasonBySlug } from "@/lib/data/queries";
import { searchEvents } from "@/lib/search";
import { getLocale, getDictionary } from "@/lib/i18n";
import { pickLocalized } from "@/lib/i18n/shared";
import EventCard from "@/components/EventCard";
import { APP_CONFIG } from "@/config/app";

/**
 * Generic season page: every seasonal programme (Margazhi, the book fair,
 * Pongal, Navaratri, college-fest season) is one row in the `seasons`
 * table plus a `collections` row pointing at it — no code change needed
 * to add another season, only data (and the sabha/organizer's permission
 * to be listed, recorded the same way as any feed source).
 */
export default async function SeasonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const season = getSeasonBySlug(slug);
  if (!season) notFound();

  const locale = await getLocale();
  const t = getDictionary(locale);
  const { events } = searchEvents({ seasonSlug: season.slug, limit: 100 });

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="rounded-2xl bg-gradient-to-br from-amber-100 to-emerald-50 p-6">
        <h1 className="text-3xl font-bold text-emerald-950">{pickLocalized(locale, season.name_en, season.name_ta)}</h1>
        {season.description_en && (
          <p className="mt-2 max-w-2xl text-emerald-900">{pickLocalized(locale, season.description_en, season.description_ta ?? season.description_en)}</p>
        )}
        <p className="mt-2 text-sm text-emerald-800">
          {new Date(season.starts_on).toLocaleDateString()} – {new Date(season.ends_on).toLocaleDateString()}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={`/feeds/season/${season.slug}.ics`} className="rounded-full bg-emerald-800 px-4 py-2 text-sm font-medium text-white">
            Subscribe to this season's calendar feed
          </Link>
          <Link href={`/search?season=${season.slug}`} className="rounded-full border border-emerald-700 px-4 py-2 text-sm font-medium text-emerald-800">
            {t("nav.search")}
          </Link>
        </div>
      </div>

      <p className="mt-6 text-sm text-neutral-500">
        {events.length} event{events.length === 1 ? "" : "s"} listed. Listing requires the organizer or sabha's permission — see{" "}
        <Link href="/about#sources" className="underline">our source policy</Link>.
      </p>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((e) => (
          <EventCard key={e.id} event={e} locale={locale} />
        ))}
      </div>
      {events.length === 0 && <p className="mt-8 text-neutral-500">No {APP_CONFIG.name} events listed for this season yet.</p>}
    </div>
  );
}
