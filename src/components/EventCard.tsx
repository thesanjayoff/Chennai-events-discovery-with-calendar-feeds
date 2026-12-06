import Link from "next/link";
import type { EventRow } from "@/types/models";
import { formatIst } from "@/lib/datetime";
import { getVenue, getCategory } from "@/lib/data/queries";
import { pickLocalized } from "@/lib/i18n/shared";
import type { Locale } from "@/config/app";

export default function EventCard({ event, locale }: { event: EventRow; locale: Locale }) {
  const venue = getVenue(event.venue_id);
  const category = getCategory(event.category_id);
  const title = pickLocalized(locale, event.title_en, event.title_ta);
  const isDemo = event.source_type === "demo" || JSON.parse(event.tags || "[]").includes("demo-data");

  return (
    <Link
      href={`/events/${event.slug}`}
      className="group flex flex-col rounded-xl border border-neutral-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
          {category ? pickLocalized(locale, category.name_en, category.name_ta) : "Event"}
        </span>
        {event.status === "cancelled" && (
          <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">Cancelled</span>
        )}
        {event.status === "postponed" && (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-700">Postponed</span>
        )}
      </div>
      <h3 className="mt-2 text-base font-semibold leading-snug text-neutral-900 group-hover:text-emerald-800">
        {title}
      </h3>
      <p className="mt-1 text-sm text-neutral-500">{formatIst(event.start_at, locale)}</p>
      {venue && <p className="mt-1 text-sm text-neutral-500">{pickLocalized(locale, venue.name_en, venue.name_ta)}</p>}
      <div className="mt-3 flex items-center gap-2 text-xs">
        <span
          className={
            "rounded-full px-2 py-0.5 font-medium " +
            (event.price_type === "free" ? "bg-sky-50 text-sky-700" : "bg-amber-50 text-amber-700")
          }
        >
          {event.price_type === "free" ? "Free" : event.price_type === "donation" ? "Donation" : "Paid"}
        </span>
        {event.online === 1 && <span className="rounded-full bg-violet-50 px-2 py-0.5 font-medium text-violet-700">Online</span>}
        {isDemo && <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-medium text-neutral-500">Sample data</span>}
      </div>
    </Link>
  );
}
