import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import {
  getEventBySlug,
  getVenue,
  getOrganizer,
  getCategory,
  getNeighbourhood,
  eventsAtVenue,
  eventsByOrganizer,
} from "@/lib/data/queries";
import { getLocale, getDictionary, pickLocalized } from "@/lib/i18n";
import { formatIst } from "@/lib/datetime";
import { eventJsonLd } from "@/lib/jsonld";
import { googleCalendarUrl, outlookCalendarUrl, singleEventIcsUrl } from "@/lib/calendar-links";
import { eventPageUrl } from "@/lib/ical/feed";
import { getAnonToken } from "@/lib/anon";
import { db } from "@/lib/db";
import { parseJsonArray, parseJsonObject, type Accessibility } from "@/types/models";
import EventCard from "@/components/EventCard";
import SaveButton from "@/components/SaveButton";
import ReportButton from "@/components/ReportButton";
import ShareButton from "@/components/ShareButton";
import TicketLink from "@/components/TicketLink";
import { assessTicketUrlRisk } from "@/lib/scam";
import { fetchDayForecast } from "@/lib/weather";
import { APP_CONFIG } from "@/config/app";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const event = getEventBySlug(slug);
  if (!event) return {};
  const venue = getVenue(event.venue_id);
  return {
    title: event.title_en,
    description: event.description_en?.slice(0, 160) ?? undefined,
    alternates: { canonical: eventPageUrl(event.slug) },
    openGraph: {
      title: event.title_en,
      description: event.description_en ?? undefined,
      type: "website",
      url: eventPageUrl(event.slug),
    },
    other: venue ? { "og:locality": venue.name_en } : undefined,
  };
}

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = getEventBySlug(slug);
  if (!event) notFound();

  const locale = await getLocale();
  const t = getDictionary(locale);
  const venue = getVenue(event.venue_id);
  const organizer = getOrganizer(event.organizer_id);
  const category = getCategory(event.category_id);
  const neighbourhood = getNeighbourhood(venue?.neighbourhood_id ?? null);
  const accessibility = parseJsonObject<Accessibility>(event.accessibility, {});
  const languages = parseJsonArray<string>(event.languages);
  const isDemo = event.source_type === "demo" || parseJsonArray<string>(event.tags).includes("demo-data");

  const anon = await getAnonToken();
  const initialSaved = anon
    ? !!db.prepare(`SELECT 1 FROM saved_events WHERE anon_token = ? AND event_id = ?`).get(anon, event.id)
    : false;

  const related = venue ? eventsAtVenue(venue.id, event.id) : [];
  const byOrganizer = organizer ? eventsByOrganizer(organizer.id, event.id) : [];

  const jsonLd = eventJsonLd(event, venue, organizer);
  const venueLabel = venue ? pickLocalized(locale, venue.name_en, venue.name_ta) : null;
  const showFraudWarning = event.price_type !== "free" && organizer && organizer.verification_level === "unverified";
  const forecast =
    event.weather_dependent === 1 && venue?.lat && venue?.lng ? await fetchDayForecast(venue.lat, venue.lng, event.start_at) : null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {isDemo && (
        <div className="mb-4 rounded-lg bg-neutral-100 px-4 py-2 text-sm text-neutral-600">
          Sample / demo data — this event was generated to populate the catalogue on first run. It is not a real scheduled event.
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {category && (
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
            {pickLocalized(locale, category.name_en, category.name_ta)}
          </span>
        )}
        {event.status === "cancelled" && (
          <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-700">{t("event.cancelled")}</span>
        )}
        {event.status === "postponed" && (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">{t("event.postponed")}</span>
        )}
        {event.status === "rescheduled" && (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">{t("event.rescheduled")}</span>
        )}
        {event.verification_state === "needs_review" && (
          <span className="rounded-full bg-neutral-200 px-3 py-1 text-xs font-medium text-neutral-600">Pending confirmation</span>
        )}
      </div>

      <h1 className="mt-3 text-2xl font-bold text-neutral-900 sm:text-3xl">{pickLocalized(locale, event.title_en, event.title_ta)}</h1>
      {locale !== "ta" && event.title_ta && <p className="mt-1 text-neutral-500">{event.title_ta}</p>}
      {locale === "ta" && event.title_en && <p className="mt-1 text-neutral-500">{event.title_en}</p>}

      <p className="mt-4 text-lg text-neutral-800">{formatIst(event.start_at, locale)}</p>
      {event.weather_dependent === 1 && (
        <p className="text-sm text-amber-700">
          ⛅{" "}
          {forecast
            ? `Forecast for ${forecast.date}: ${forecast.minC.toFixed(0)}–${forecast.maxC.toFixed(0)}°C, ${forecast.precipitationProbability}% chance of rain. This is an outdoor/weather-dependent event — check closer to the date.`
            : t("event.weatherNote")}
        </p>
      )}

      {venueLabel && (
        <div className="mt-2 text-neutral-700">
          <p>{venueLabel}</p>
          {venue?.address && <p className="text-sm text-neutral-500">{venue.address}</p>}
        </div>
      )}
      {event.online === 1 && (
        <p className="mt-2 text-violet-700">
          {t("event.online")} {event.stream_url && <a href={event.stream_url} className="underline">· join link</a>}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        <span className="rounded-full bg-sky-50 px-3 py-1 font-medium text-sky-700">
          {event.price_type === "free"
            ? t("event.free")
            : event.price_type === "donation"
              ? t("event.donation")
              : `${t("event.paid")} · ₹${event.price_min ?? "?"}${event.price_max && event.price_max !== event.price_min ? `–₹${event.price_max}` : ""}`}
        </span>
        {languages.map((l) => (
          <span key={l} className="rounded-full bg-neutral-100 px-3 py-1 text-neutral-600">{l}</span>
        ))}
        {accessibility.wheelchair && <span className="rounded-full bg-neutral-100 px-3 py-1 text-neutral-600">♿ Wheelchair access</span>}
        {accessibility.sign_language && <span className="rounded-full bg-neutral-100 px-3 py-1 text-neutral-600">🤟 Sign language</span>}
        {accessibility.hearing_support && <span className="rounded-full bg-neutral-100 px-3 py-1 text-neutral-600">🔊 Hearing support</span>}
        <span className="text-neutral-400">· {event.interested_count} {t("event.interested")}</span>
      </div>

      {showFraudWarning && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          ⚠️ {t("event.fraudWarning")}
        </div>
      )}

      {event.description_en && <p className="mt-6 whitespace-pre-wrap leading-relaxed text-neutral-800">{pickLocalized(locale, event.description_en, event.description_ta)}</p>}

      <div className="mt-6 flex flex-wrap gap-2">
        {event.ticket_url && event.status !== "cancelled" && (
          <TicketLink url={event.ticket_url} risk={assessTicketUrlRisk(event.ticket_url)} label={t("event.getTickets")} />
        )}
        <SaveButton eventId={event.id} slug={event.slug} initialSaved={initialSaved} labelSave={t("event.save")} labelSaved={t("event.saved")} />
        <ShareButton title={event.title_en} url={eventPageUrl(event.slug)} label={t("event.share")} />
      </div>

      {event.status !== "cancelled" && (
        <div className="mt-6 rounded-xl border border-neutral-200 p-4">
          <h2 className="text-sm font-semibold text-neutral-900">{t("event.addToCalendar")}</h2>
          <div className="mt-2 flex flex-wrap gap-2 text-sm">
            <a href={singleEventIcsUrl(event.slug)} className="rounded-full border border-neutral-300 px-3 py-1.5 hover:border-emerald-700">{t("event.downloadIcs")}</a>
            <a href={googleCalendarUrl(event, venueLabel)} target="_blank" rel="noopener noreferrer" className="rounded-full border border-neutral-300 px-3 py-1.5 hover:border-emerald-700">{t("event.googleCalendar")}</a>
            <a href={outlookCalendarUrl(event, venueLabel)} target="_blank" rel="noopener noreferrer" className="rounded-full border border-neutral-300 px-3 py-1.5 hover:border-emerald-700">{t("event.outlookCalendar")}</a>
          </div>
        </div>
      )}

      {venue?.lat && venue?.lng && (
        <div className="mt-6">
          <h2 className="text-sm font-semibold text-neutral-900">{t("event.gettingThere")}</h2>
          <ul className="mt-2 space-y-1 text-sm text-neutral-700">
            {venue.nearest_metro && <li>🚇 {t("event.nearestMetro")}: {venue.nearest_metro}</li>}
            {venue.nearest_bus && <li>🚌 {t("event.nearestBus")}: {venue.nearest_bus}</li>}
            <li>
              <a
                className="text-emerald-700 underline"
                target="_blank"
                rel="noopener noreferrer"
                href={`https://www.openstreetmap.org/directions?to=${venue.lat},${venue.lng}`}
              >
                Directions (OpenStreetMap)
              </a>
            </li>
            {neighbourhood && <li>{pickLocalized(locale, neighbourhood.name_en, neighbourhood.name_ta)}</li>}
          </ul>
        </div>
      )}

      <div className="mt-6 text-xs text-neutral-400">
        {t("event.sourceCredit")}: {event.source_type} · {t("event.lastUpdated")} {formatIst(event.updated_at, locale)}
        {event.source_url && (
          <>
            {" "}·{" "}
            <a href={event.source_url} className="underline" target="_blank" rel="noopener noreferrer">original source</a>
          </>
        )}
      </div>

      <div className="mt-4">
        <ReportButton eventId={event.id} label={t("event.reportProblem")} />
      </div>

      {related.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold text-neutral-900">{t("event.relatedAtVenue")}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {related.map((e) => <EventCard key={e.id} event={e} locale={locale} />)}
          </div>
        </section>
      )}
      {byOrganizer.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold text-neutral-900">{t("event.relatedByOrganizer")}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {byOrganizer.map((e) => <EventCard key={e.id} event={e} locale={locale} />)}
          </div>
        </section>
      )}

      <p className="mt-10 text-xs text-neutral-400">
        <Link href="/about#privacy" className="underline">Privacy</Link> · {APP_CONFIG.name} aggregates from permitted sources only — see our <Link href="/about#sources" className="underline">source policy</Link>.
      </p>
    </div>
  );
}
