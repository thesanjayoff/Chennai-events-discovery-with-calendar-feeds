import { notFound } from "next/navigation";
import Link from "next/link";
import { getCollectionBySlug } from "@/lib/data/queries";
import { searchEvents, type SearchFilters } from "@/lib/search";
import { getLocale, getDictionary } from "@/lib/i18n";
import { pickLocalized } from "@/lib/i18n/shared";
import EventCard from "@/components/EventCard";

export default async function CollectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const collection = getCollectionBySlug(slug);
  if (!collection) notFound();

  const locale = await getLocale();
  const t = getDictionary(locale);
  const filter: SearchFilters = JSON.parse(collection.filter_json || "{}");
  const { events } = searchEvents({ ...filter, limit: 100 });

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-bold text-neutral-900">{pickLocalized(locale, collection.name_en, collection.name_ta)}</h1>
      {collection.description_en && (
        <p className="mt-2 max-w-2xl text-neutral-600">
          {pickLocalized(locale, collection.description_en, collection.description_ta ?? collection.description_en)}
        </p>
      )}
      <p className="mt-4 text-sm text-neutral-500">
        {events.length} event{events.length === 1 ? "" : "s"} ·{" "}
        <Link href={`/feeds/new?${new URLSearchParams(filter as Record<string, string>).toString()}`} className="underline">
          {t("filters.createFeed")}
        </Link>
      </p>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((e) => (
          <EventCard key={e.id} event={e} locale={locale} />
        ))}
      </div>
      {events.length === 0 && <p className="mt-8 text-neutral-500">Nothing in this collection right now.</p>}
    </div>
  );
}
