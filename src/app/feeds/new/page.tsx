import { createFilterFeed } from "../actions";
import { searchEvents, type SearchFilters } from "@/lib/search";
import { getDictionary, getLocale } from "@/lib/i18n";

type SP = Record<string, string | string[] | undefined>;
function one(sp: SP, key: string): string | undefined {
  const v = sp[key];
  return Array.isArray(v) ? v[0] : v;
}

export default async function NewFeedPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const locale = await getLocale();
  const t = getDictionary(locale);

  const filters: SearchFilters = {
    q: one(sp, "q"),
    category: one(sp, "category"),
    dateRange: (one(sp, "dateRange") as SearchFilters["dateRange"]) ?? undefined,
    priceType: (one(sp, "priceType") as SearchFilters["priceType"]) ?? undefined,
    neighbourhood: one(sp, "neighbourhood"),
    language: one(sp, "language"),
    accessibility: (one(sp, "accessibility") as SearchFilters["accessibility"]) ?? undefined,
    mode: (one(sp, "mode") as SearchFilters["mode"]) ?? undefined,
    timeOfDay: (one(sp, "timeOfDay") as SearchFilters["timeOfDay"]) ?? undefined,
    limit: 1000,
  };
  const { total } = searchEvents(filters);
  const filterJson = JSON.stringify(filters);
  const defaultLabel =
    [filters.category, filters.neighbourhood, filters.priceType, filters.dateRange].filter(Boolean).join(" · ") ||
    "My Nigazhvu feed";

  return (
    <div className="mx-auto max-w-xl px-4 py-10">
      <h1 className="text-2xl font-bold text-neutral-900">{t("filters.createFeed")}</h1>
      <p className="mt-2 text-neutral-600">
        This feed currently matches <strong>{total}</strong> event{total === 1 ? "" : "s"}. New matching events will
        appear automatically; the link you get is unguessable, so keep it private if you&rsquo;d rather not share it.
      </p>
      <form action={createFilterFeed} className="mt-6 flex flex-col gap-3">
        <input type="hidden" name="filterJson" value={filterJson} />
        <label className="text-sm font-medium text-neutral-700">
          Name this feed
          <input name="label" defaultValue={defaultLabel} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" required />
        </label>
        <button type="submit" className="rounded-full bg-emerald-800 px-5 py-2.5 font-semibold text-white">Create feed</button>
      </form>
    </div>
  );
}
