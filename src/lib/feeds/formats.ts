import type { EventRow } from "@/types/models";
import { buildCalendar, addEventToCalendar, eventPageUrl } from "../ical/feed";
import { getVenue, getCategory } from "../data/queries";
import { APP_NAME } from "@/config/app";
import type { ResolvedFeed } from "./resolve";

export interface FeedOptions {
  feedUrl: string;
  reminderMinutes?: number;
}

export function toIcs(resolved: ResolvedFeed, opts: FeedOptions): string {
  const calendar = buildCalendar({
    name: `${resolved.title} — ${APP_NAME}`,
    description: resolved.description,
    feedUrl: opts.feedUrl,
    reminderMinutes: opts.reminderMinutes,
  });
  for (const event of resolved.events) {
    const venue = getVenue(event.venue_id);
    const category = getCategory(event.category_id);
    addEventToCalendar(
      calendar,
      event,
      {
        venueName: venue?.name_en,
        venueAddress: venue?.address,
        lat: venue?.lat,
        lng: venue?.lng,
        categoryName: category?.name_en,
      },
      opts.reminderMinutes
    );
  }
  return calendar.toString();
}

function eventToJson(e: EventRow) {
  const venue = getVenue(e.venue_id);
  const category = getCategory(e.category_id);
  return {
    id: e.id,
    uid: e.uid,
    slug: e.slug,
    url: eventPageUrl(e.slug),
    title: { en: e.title_en, ta: e.title_ta },
    description: { en: e.description_en, ta: e.description_ta },
    category: category?.slug ?? null,
    start: e.start_at,
    end: e.end_at,
    allDay: !!e.all_day,
    timezone: e.timezone,
    recurrenceRule: e.recurrence_rule,
    status: e.status,
    price: { type: e.price_type, min: e.price_min, max: e.price_max, currency: e.currency },
    ticketUrl: e.ticket_url,
    venue: venue
      ? { name: venue.name_en, address: venue.address, lat: venue.lat, lng: venue.lng, nearestMetro: venue.nearest_metro }
      : null,
    online: !!e.online,
    streamUrl: e.stream_url,
    languages: JSON.parse(e.languages || "[]"),
    updatedAt: e.updated_at,
  };
}

export function toJsonFeed(resolved: ResolvedFeed, opts: FeedOptions) {
  return {
    title: resolved.title,
    description: resolved.description,
    generator: APP_NAME,
    feedUrl: opts.feedUrl,
    generatedAt: new Date().toISOString(),
    count: resolved.events.length,
    events: resolved.events.map(eventToJson),
  };
}

function xmlEscape(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]!));
}

export function toRssFeed(resolved: ResolvedFeed, opts: FeedOptions): string {
  const items = resolved.events
    .map((e) => {
      const url = eventPageUrl(e.slug);
      const venue = getVenue(e.venue_id);
      const desc = `${e.description_en ?? ""}${venue ? ` — ${venue.name_en}` : ""}`;
      return `
    <item>
      <title>${xmlEscape(e.title_en)}${e.status === "cancelled" ? " (CANCELLED)" : ""}</title>
      <link>${xmlEscape(url)}</link>
      <guid isPermaLink="false">${xmlEscape(e.uid)}</guid>
      <pubDate>${new Date(e.updated_at).toUTCString()}</pubDate>
      <description>${xmlEscape(desc)}</description>
    </item>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${xmlEscape(resolved.title)} — ${xmlEscape(APP_NAME)}</title>
    <link>${xmlEscape(opts.feedUrl)}</link>
    <description>${xmlEscape(resolved.description)}</description>
    <generator>${xmlEscape(APP_NAME)}</generator>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>${items}
  </channel>
</rss>`;
}
