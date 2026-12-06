import Link from "next/link";
import { getLocale, getDictionary, pickLocalized } from "@/lib/i18n";
import { upcomingEvents, listCollections, listCategories } from "@/lib/data/queries";
import EventCard from "@/components/EventCard";

export default async function HomePage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const events = upcomingEvents(12);
  const collections = listCollections();
  const categories = listCategories();

  return (
    <div>
      <section className="bg-gradient-to-b from-emerald-900 to-emerald-800 px-4 py-10 text-white">
        <div className="mx-auto max-w-6xl">
          <h1 className="text-3xl font-bold sm:text-4xl">{t("home.heroTitle")}</h1>
          <p className="mt-3 max-w-2xl text-emerald-50">{t("home.heroSubtitle")}</p>
          <form action="/search" className="mt-6 flex max-w-xl gap-2">
            <input
              name="q"
              placeholder={t("home.searchPlaceholder")}
              className="flex-1 rounded-full border-0 px-4 py-3 text-neutral-900 shadow-inner outline-none ring-2 ring-transparent focus:ring-amber-400"
            />
            <button className="rounded-full bg-amber-400 px-5 py-3 font-semibold text-emerald-950 hover:bg-amber-300">
              {t("nav.search")}
            </button>
          </form>
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            <Link href="/search?dateRange=today" className="rounded-full bg-white/10 px-3 py-1.5 hover:bg-white/20">{t("home.today")}</Link>
            <Link href="/search?dateRange=weekend" className="rounded-full bg-white/10 px-3 py-1.5 hover:bg-white/20">{t("home.thisWeekend")}</Link>
            <Link href="/search?dateRange=next7" className="rounded-full bg-white/10 px-3 py-1.5 hover:bg-white/20">{t("home.next7Days")}</Link>
            <Link href="/search?priceType=free&dateRange=weekend" className="rounded-full bg-white/10 px-3 py-1.5 hover:bg-white/20">{t("home.freeEvents")}</Link>
            <Link href="/season/margazhi" className="rounded-full bg-amber-400/90 px-3 py-1.5 font-medium text-emerald-950 hover:bg-amber-300">{t("season.margazhiTitle")}</Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-6">
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <Link
              key={c.id}
              href={`/search?category=${c.slug}`}
              className="rounded-full border border-neutral-200 px-3 py-1.5 text-sm text-neutral-700 hover:border-emerald-600 hover:text-emerald-800"
            >
              {pickLocalized(locale, c.name_en, c.name_ta)}
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-4">
        <h2 className="text-lg font-semibold text-neutral-900">{t("home.collections")}</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {collections.map((c) => (
            <Link
              key={c.id}
              href={c.season_id ? `/season/${c.slug.replace("-season", "")}` : `/collections/${c.slug}`}
              className="rounded-xl bg-neutral-100 p-4 text-sm font-medium text-neutral-800 hover:bg-emerald-50 hover:text-emerald-900"
            >
              {pickLocalized(locale, c.name_en, c.name_ta)}
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-neutral-900">{t("home.upcoming")}</h2>
          <Link href="/search" className="text-sm font-medium text-emerald-700 hover:underline">{t("home.viewAll")}</Link>
        </div>
        {events.length === 0 ? (
          <p className="mt-4 text-neutral-500">{t("home.noEvents")}</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((e) => (
              <EventCard key={e.id} event={e} locale={locale} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
