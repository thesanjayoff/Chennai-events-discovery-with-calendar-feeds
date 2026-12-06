import Link from "next/link";
import { searchEvents, type SearchFilters } from "@/lib/search";
import { listCategories, listNeighbourhoods } from "@/lib/data/queries";
import { getLocale, getDictionary, pickLocalized } from "@/lib/i18n";
import EventCard from "@/components/EventCard";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Search events" };

type SP = Record<string, string | string[] | undefined>;

function one(sp: SP, key: string): string | undefined {
  const v = sp[key];
  return Array.isArray(v) ? v[0] : v;
}

function buildFilters(sp: SP): SearchFilters {
  return {
    q: one(sp, "q"),
    category: one(sp, "category"),
    dateRange: (one(sp, "dateRange") as SearchFilters["dateRange"]) ?? undefined,
    priceType: (one(sp, "priceType") as SearchFilters["priceType"]) ?? undefined,
    neighbourhood: one(sp, "neighbourhood"),
    language: one(sp, "language"),
    accessibility: (one(sp, "accessibility") as SearchFilters["accessibility"]) ?? undefined,
    mode: (one(sp, "mode") as SearchFilters["mode"]) ?? undefined,
    timeOfDay: (one(sp, "timeOfDay") as SearchFilters["timeOfDay"]) ?? undefined,
    limit: 36,
  };
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const locale = await getLocale();
  const t = getDictionary(locale);
  const filters = buildFilters(sp);
  const { events, total } = searchEvents(filters);
  const categories = listCategories();
  const neighbourhoods = listNeighbourhoods();

  const feedParams = new URLSearchParams();
  Object.entries(sp).forEach(([k, v]) => {
    if (v && k !== "page") feedParams.set(k, Array.isArray(v) ? v[0] : v);
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <form method="get" className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        <input
          type="search"
          name="q"
          defaultValue={one(sp, "q") ?? ""}
          placeholder={t("home.searchPlaceholder")}
          className="col-span-2 rounded-lg border border-neutral-300 px-3 py-2 text-sm sm:col-span-4 lg:col-span-2"
        />
        <select name="category" defaultValue={one(sp, "category") ?? ""} className="rounded-lg border border-neutral-300 px-2 py-2 text-sm">
          <option value="">{t("filters.category")}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>{pickLocalized(locale, c.name_en, c.name_ta)}</option>
          ))}
        </select>
        <select name="dateRange" defaultValue={one(sp, "dateRange") ?? ""} className="rounded-lg border border-neutral-300 px-2 py-2 text-sm">
          <option value="">{t("filters.date")}</option>
          <option value="today">{t("home.today")}</option>
          <option value="weekend">{t("home.thisWeekend")}</option>
          <option value="next7">{t("home.next7Days")}</option>
        </select>
        <select name="priceType" defaultValue={one(sp, "priceType") ?? ""} className="rounded-lg border border-neutral-300 px-2 py-2 text-sm">
          <option value="">{t("filters.price")}</option>
          <option value="free">{t("event.free")}</option>
          <option value="paid">{t("event.paid")}</option>
          <option value="donation">{t("event.donation")}</option>
        </select>
        <select name="neighbourhood" defaultValue={one(sp, "neighbourhood") ?? ""} className="rounded-lg border border-neutral-300 px-2 py-2 text-sm">
          <option value="">{t("filters.neighbourhood")}</option>
          {neighbourhoods.map((n) => (
            <option key={n.id} value={n.slug}>{pickLocalized(locale, n.name_en, n.name_ta)}</option>
          ))}
        </select>
        <select name="mode" defaultValue={one(sp, "mode") ?? ""} className="rounded-lg border border-neutral-300 px-2 py-2 text-sm">
          <option value="">{t("filters.mode")}</option>
          <option value="online">{t("event.online")}</option>
          <option value="in_person">{t("event.inPerson")}</option>
        </select>
        <select name="timeOfDay" defaultValue={one(sp, "timeOfDay") ?? ""} className="rounded-lg border border-neutral-300 px-2 py-2 text-sm">
          <option value="">{t("filters.timeOfDay")}</option>
          <option value="morning">{t("filters.morning")}</option>
          <option value="afternoon">{t("filters.afternoon")}</option>
          <option value="evening">{t("filters.evening")}</option>
        </select>
        <select name="accessibility" defaultValue={one(sp, "accessibility") ?? ""} className="rounded-lg border border-neutral-300 px-2 py-2 text-sm">
          <option value="">{t("filters.accessibility")}</option>
          <option value="wheelchair">Wheelchair access</option>
          <option value="hearing_support">Hearing support</option>
          <option value="sign_language">Sign language</option>
        </select>
        <button className="rounded-lg bg-emerald-800 px-3 py-2 text-sm font-semibold text-white">{t("filters.apply")}</button>
        <Link href="/search" className="flex items-center justify-center rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-600">
          {t("filters.clear")}
        </Link>
      </form>

      <div className="mt-4 flex items-center justify-between">
        <p className="text-sm text-neutral-500">{total} events</p>
        <Link
          href={`/feeds/new?${feedParams.toString()}`}
          className="text-sm font-medium text-emerald-700 hover:underline"
        >
          {t("filters.createFeed")}
        </Link>
      </div>

      {events.length === 0 ? (
        <p className="mt-8 text-neutral-500">{t("home.noEvents")}</p>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((e) => (
            <EventCard key={e.id} event={e} locale={locale} />
          ))}
        </div>
      )}
    </div>
  );
}
