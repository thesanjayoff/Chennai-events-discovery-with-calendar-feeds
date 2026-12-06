import Link from "next/link";
import { db } from "@/lib/db";
import { listNeighbourhoods, listVenues } from "@/lib/data/queries";
import { getLocale } from "@/lib/i18n";
import { pickLocalized } from "@/lib/i18n/shared";
import VenueMap, { type MapVenue } from "@/components/VenueMap";

export default async function MapPage({ searchParams }: { searchParams: Promise<{ neighbourhood?: string; metro?: string }> }) {
  const sp = await searchParams;
  const locale = await getLocale();
  const venues = listVenues();
  const neighbourhoods = listNeighbourhoods();

  const counts = db
    .prepare(
      `SELECT venue_id, COUNT(*) AS c FROM events WHERE moderation_status = 'approved' AND start_at >= datetime('now') GROUP BY venue_id`
    )
    .all() as { venue_id: string; c: number }[];
  const countByVenue = new Map(counts.map((c) => [c.venue_id, c.c]));

  const filtered = venues.filter((v) => {
    if (sp.neighbourhood && v.neighbourhood_id !== sp.neighbourhood) return false;
    if (sp.metro && !v.nearest_metro) return false;
    return true;
  });

  const mapVenues: MapVenue[] = filtered
    .filter((v) => v.lat && v.lng)
    .map((v) => ({
      id: v.id,
      name: v.name_en,
      lat: v.lat!,
      lng: v.lng!,
      neighbourhood: null,
      upcomingCount: countByVenue.get(v.id) ?? 0,
    }));

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="text-2xl font-bold text-neutral-900">Venues &amp; map</h1>
      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        <Link href="/map" className={`rounded-full px-3 py-1 ${!sp.neighbourhood && !sp.metro ? "bg-emerald-800 text-white" : "border border-neutral-300 text-neutral-600"}`}>
          All
        </Link>
        <Link href="/map?metro=1" className={`rounded-full px-3 py-1 ${sp.metro ? "bg-emerald-800 text-white" : "border border-neutral-300 text-neutral-600"}`}>
          Near a Metro station
        </Link>
        {neighbourhoods.map((n) => (
          <Link
            key={n.id}
            href={`/map?neighbourhood=${n.id}`}
            className={`rounded-full px-3 py-1 ${sp.neighbourhood === n.id ? "bg-emerald-800 text-white" : "border border-neutral-300 text-neutral-600"}`}
          >
            {pickLocalized(locale, n.name_en, n.name_ta)}
          </Link>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="h-[480px]">
          <VenueMap venues={mapVenues} />
        </div>
        <div className="max-h-[480px] space-y-2 overflow-y-auto">
          {filtered.map((v) => (
            <Link key={v.id} href={`/map/${v.id}`} className="block rounded-lg border border-neutral-200 p-3 text-sm hover:border-emerald-600">
              <p className="font-medium text-neutral-900">{v.name_en}</p>
              <p className="text-neutral-500">
                {v.address ?? "—"} {v.nearest_metro && <>· 🚇 {v.nearest_metro}</>}
              </p>
              <p className="text-xs text-emerald-700">{countByVenue.get(v.id) ?? 0} upcoming</p>
            </Link>
          ))}
          {filtered.length === 0 && <p className="text-neutral-500">No venues match this filter.</p>}
        </div>
      </div>
      <p className="mt-4 text-xs text-neutral-400">Map data © OpenStreetMap contributors.</p>
    </div>
  );
}
