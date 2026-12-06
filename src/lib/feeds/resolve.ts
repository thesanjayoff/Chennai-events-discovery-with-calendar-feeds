import { db } from "../db";
import { searchEvents, type SearchFilters } from "../search";
import {
  getCategoryBySlug,
  getNeighbourhoodBySlug,
  getSeasonBySlug,
  getVenue,
  getOrganizer,
} from "../data/queries";
import { pickLocalized } from "../i18n/shared";
import type { Locale } from "@/config/app";
import type { EventRow } from "@/types/models";

export type FeedType = "category" | "neighbourhood" | "venue" | "organizer" | "season" | "personal" | "all";

export interface ResolvedFeed {
  title: string;
  description: string;
  events: EventRow[];
  found: boolean;
  /** For personal feeds only: revoked secret feeds resolve but should 410. */
  revoked?: boolean;
}

const MAX_FEED_EVENTS = 1000;

export function resolveFeed(type: FeedType, param: string, locale: Locale = "en"): ResolvedFeed {
  const base: SearchFilters = { limit: MAX_FEED_EVENTS, offset: 0 };

  if (type === "all") {
    const { events } = searchEvents(base);
    return { title: "All upcoming events", description: "Every approved upcoming event.", events, found: true };
  }

  if (type === "category") {
    const category = getCategoryBySlug(param);
    if (!category) return { title: "", description: "", events: [], found: false };
    const { events } = searchEvents({ ...base, category: param });
    return {
      title: pickLocalized(locale, category.name_en, category.name_ta),
      description: `Upcoming ${category.name_en} events.`,
      events,
      found: true,
    };
  }

  if (type === "neighbourhood") {
    const n = getNeighbourhoodBySlug(param);
    if (!n) return { title: "", description: "", events: [], found: false };
    const { events } = searchEvents({ ...base, neighbourhood: param });
    return {
      title: pickLocalized(locale, n.name_en, n.name_ta),
      description: `Upcoming events in ${n.name_en}.`,
      events,
      found: true,
    };
  }

  if (type === "venue") {
    const venue = getVenue(param);
    if (!venue) return { title: "", description: "", events: [], found: false };
    const { events } = searchEvents({ ...base, venueId: param });
    return {
      title: pickLocalized(locale, venue.name_en, venue.name_ta),
      description: `Upcoming events at ${venue.name_en}.`,
      events,
      found: true,
    };
  }

  if (type === "organizer") {
    const org = getOrganizer(param);
    if (!org) return { title: "", description: "", events: [], found: false };
    const { events } = searchEvents({ ...base, organizerId: param });
    return {
      title: pickLocalized(locale, org.name_en, org.name_ta),
      description: `Upcoming events by ${org.name_en}.`,
      events,
      found: true,
    };
  }

  if (type === "season") {
    const season = getSeasonBySlug(param);
    if (!season) return { title: "", description: "", events: [], found: false };
    const { events } = searchEvents({ ...base, seasonSlug: param });
    return {
      title: pickLocalized(locale, season.name_en, season.name_ta),
      description: season.description_en ?? "",
      events,
      found: true,
    };
  }

  if (type === "personal") {
    const feed = db
      .prepare(`SELECT * FROM personal_feeds WHERE secret_token = ?`)
      .get(param) as
      | { id: string; label: string | null; filter_json: string; source_mode: string; anon_token: string | null; revoked: number }
      | undefined;
    if (!feed) return { title: "", description: "", events: [], found: false };
    if (feed.revoked) return { title: "", description: "", events: [], found: true, revoked: true };

    db.prepare(`UPDATE personal_feeds SET last_accessed_at = datetime('now') WHERE id = ?`).run(feed.id);

    if (feed.source_mode === "saved" && feed.anon_token) {
      const events = db
        .prepare(
          `SELECT e.* FROM events e JOIN saved_events s ON s.event_id = e.id WHERE s.anon_token = ? AND e.moderation_status = 'approved' ORDER BY e.start_at`
        )
        .all(feed.anon_token) as EventRow[];
      return { title: feed.label ?? "My saved events", description: "Your saved events.", events, found: true };
    }

    const filters = JSON.parse(feed.filter_json || "{}") as SearchFilters;
    const { events } = searchEvents({ ...filters, limit: MAX_FEED_EVENTS, offset: 0 });
    return { title: feed.label ?? "My Nigazhvu feed", description: "Your personal filtered feed.", events, found: true };
  }

  return { title: "", description: "", events: [], found: false };
}
