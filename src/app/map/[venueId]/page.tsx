import { notFound } from "next/navigation";
import Link from "next/link";
import { getVenue, getNeighbourhood } from "@/lib/data/queries";
import { db } from "@/lib/db";
import { getLocale } from "@/lib/i18n";
import { pickLocalized } from "@/lib/i18n/shared";
import EventCard from "@/components/EventCard";
import VenueMap from "@/components/VenueMap";
import type { EventRow } from "@/types/models";

export default async function VenueDetailPage({ params }: { params: Promise<{ venueId: string }> }) {
  const { venueId } = await params;
  const venue = getVenue(venueId);
  if (!venue) notFound();
  const locale = await getLocale();
  const neighbourhood = getNeighbourhood(venue.neighbourhood_id);
  const events = db
    .prepare(`SELECT * FROM events WHERE venue_id = ? AND moderation_status = 'approved' AND start_at >= datetime('now') ORDER BY start_at LIMIT 20`)
    .all(venueId) as EventRow[];

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <Link href="/map" className="text-sm text-neutral-500 underline">← All venues</Link>
      <h1 className="mt-2 text-2xl font-bold text-neutral-900">{pickLocalized(locale, venue.name_en, venue.name_ta ?? venue.name_en)}</h1>
      <p className="mt-1 text-neutral-600">
        {venue.address}
        {neighbourhood && <> · {pickLocalized(locale, neighbourhood.name_en, neighbourhood.name_ta)}</>}
      </p>
      <div className="mt-2 flex flex-wrap gap-3 text-sm text-neutral-500">
        {venue.nearest_metro && <span>🚇 {venue.nearest_metro}</span>}
        {venue.nearest_bus && <span>🚌 {venue.nearest_bus}</span>}
        {venue.parking_notes && <span>🅿️ {venue.parking_notes}</span>}
      </div>
      {venue.lat && venue.lng && (
        <a
          href={`https://www.openstreetmap.org/directions?to=${venue.lat},${venue.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-block rounded-full bg-emerald-800 px-4 py-2 text-sm font-medium text-white"
        >
          Get directions
        </a>
      )}

      {venue.lat && venue.lng && (
        <div className="mt-6 h-64">
          <VenueMap venues={[{ id: venue.id, name: venue.name_en, lat: venue.lat, lng: venue.lng, neighbourhood: null, upcomingCount: events.length }]} />
        </div>
      )}

      <h2 className="mt-8 text-lg font-semibold text-neutral-900">Upcoming events here</h2>
      <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {events.map((e) => <EventCard key={e.id} event={e} locale={locale} />)}
      </div>
      {events.length === 0 && <p className="mt-3 text-neutral-500">No upcoming events listed at this venue.</p>}
    </div>
  );
}
