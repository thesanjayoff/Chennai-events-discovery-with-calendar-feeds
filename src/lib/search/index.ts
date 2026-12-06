import { db } from "../db";
import { expandQuery } from "./transliterate";
import { resolveDateRange, type DateRangeKey, toIstParts } from "../datetime";
import type { EventRow } from "@/types/models";

export interface SearchFilters {
  q?: string;
  category?: string;
  dateRange?: DateRangeKey;
  dateFrom?: string;
  dateTo?: string;
  priceType?: "free" | "paid" | "donation";
  priceMax?: number;
  neighbourhood?: string;
  language?: string;
  accessibility?: "wheelchair" | "hearing_support" | "sign_language" | "seating";
  mode?: "online" | "in_person";
  timeOfDay?: "morning" | "afternoon" | "evening";
  venueId?: string;
  organizerId?: string;
  ageSuitability?: string;
  seasonSlug?: string;
  includeNonApproved?: boolean;
  tag?: string;
  limit?: number;
  offset?: number;
}

export interface SearchResult {
  events: EventRow[];
  total: number;
}

function wordsOf(s: string): string[] {
  return (s.toLowerCase().match(/[a-z0-9஀-௿]+/gi) ?? []).filter((w) => w.length >= 3);
}

function trigramSet(s: string): Set<string> {
  const grams = new Set<string>();
  const norm = s.toLowerCase();
  if (norm.length < 3) {
    if (norm) grams.add(norm);
    return grams;
  }
  for (let i = 0; i <= norm.length - 3; i++) grams.add(norm.slice(i, i + 3));
  return grams;
}

function diceCoefficient(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let overlap = 0;
  for (const g of a) if (b.has(g)) overlap++;
  return (2 * overlap) / (a.size + b.size);
}

/**
 * Relevance score for one event body against a raw query string. Two tiers:
 *  1. Exact substring match on the query or any of its curated synonym/
 *     transliteration equivalents (see transliterate.ts) — high precision,
 *     and what makes "kutcheri" find a Tamil-titled event (its indexed body
 *     already contains "kutcheri" because the synonym group was expanded in
 *     at index time; see buildSearchBody).
 *  2. Word-level trigram (Dice) similarity, for genuine typos in words that
 *     aren't in the synonym dictionary ("consert" ~ "concert").
 * Every query word must hit at least one tier for the event to match at all.
 */
function scoreBody(body: string, rawQuery: string): number {
  const bodyLower = body.toLowerCase();
  const bodyWords = wordsOf(body);
  const bodyTrigrams = bodyWords.map((w) => ({ w, t: trigramSet(w) }));
  const queryWords = wordsOf(rawQuery);
  if (queryWords.length === 0) return 0;

  let total = 0;
  for (const qWord of queryWords) {
    const expandedTerms = expandQuery(qWord);
    let best = 0;
    for (const term of expandedTerms) {
      if (bodyLower.includes(term.toLowerCase())) {
        best = Math.max(best, 1);
      }
    }
    if (best < 1) {
      const qTri = trigramSet(qWord);
      for (const { t } of bodyTrigrams) {
        best = Math.max(best, diceCoefficient(qTri, t));
      }
    }
    if (best < 0.35) return 0; // this query word found nothing close enough — reject the doc
    total += best;
  }
  return total / queryWords.length;
}

export function searchEvents(filters: SearchFilters): SearchResult {
  const conds: string[] = [];
  const params: Record<string, unknown> = {};

  if (!filters.includeNonApproved) conds.push("e.moderation_status = 'approved'");

  if (filters.category) {
    conds.push("(c.slug = @category OR sc.slug = @category)");
    params.category = filters.category;
  }
  if (filters.tag) {
    conds.push("e.tags LIKE @tagLike");
    params.tagLike = `%"${filters.tag}"%`;
  }

  const range = filters.dateRange
    ? resolveDateRange(filters.dateRange, { from: filters.dateFrom, to: filters.dateTo })
    : { from: filters.dateFrom ?? null, to: filters.dateTo ?? null };
  if (range.from) {
    conds.push("e.start_at >= @dateFrom");
    params.dateFrom = range.from;
  }
  if (range.to) {
    conds.push("e.start_at < @dateTo");
    params.dateTo = range.to;
  }

  if (filters.priceType) {
    conds.push("e.price_type = @priceType");
    params.priceType = filters.priceType;
  }
  if (typeof filters.priceMax === "number") {
    conds.push("(e.price_type = 'free' OR e.price_min <= @priceMax OR e.price_min IS NULL)");
    params.priceMax = filters.priceMax;
  }
  if (filters.neighbourhood) {
    conds.push("n.slug = @neighbourhood");
    params.neighbourhood = filters.neighbourhood;
  }
  if (filters.language) {
    conds.push("e.languages LIKE @langLike");
    params.langLike = `%"${filters.language}"%`;
  }
  if (filters.accessibility) {
    conds.push("e.accessibility LIKE @accLike");
    params.accLike = `%"${filters.accessibility}":true%`;
  }
  if (filters.mode === "online") conds.push("e.online = 1");
  if (filters.mode === "in_person") conds.push("e.online = 0");
  if (filters.venueId) {
    conds.push("e.venue_id = @venueId");
    params.venueId = filters.venueId;
  }
  if (filters.organizerId) {
    conds.push("e.organizer_id = @organizerId");
    params.organizerId = filters.organizerId;
  }
  if (filters.ageSuitability) {
    conds.push("e.age_suitability = @ageSuitability");
    params.ageSuitability = filters.ageSuitability;
  }
  if (filters.seasonSlug) {
    conds.push("s.slug = @seasonSlug");
    params.seasonSlug = filters.seasonSlug;
  }

  const baseFrom = `
    FROM events e
    LEFT JOIN categories c ON c.id = e.category_id
    LEFT JOIN categories sc ON sc.id = e.subcategory_id
    LEFT JOIN venues v ON v.id = e.venue_id
    LEFT JOIN neighbourhoods n ON n.id = v.neighbourhood_id
    LEFT JOIN seasons s ON s.id = e.season_id
  `;
  const whereSql = conds.length ? `WHERE ${conds.join(" AND ")}` : "";
  const rows = db.prepare(`SELECT e.* ${baseFrom} ${whereSql}`).all(params) as EventRow[];

  let filtered = rows;
  if (filters.timeOfDay) {
    filtered = filtered.filter((e) => {
      const hour = toIstParts(e.start_at).hour;
      const bucket = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
      return bucket === filters.timeOfDay;
    });
  }

  if (filters.q && filters.q.trim()) {
    const bodyByEventId = new Map<string, string>(
      (db.prepare(`SELECT event_id, body FROM events_fts`).all() as { event_id: string; body: string }[]).map(
        (r) => [r.event_id, r.body]
      )
    );
    const scored = filtered
      .map((e) => ({ e, score: scoreBody(bodyByEventId.get(e.id) ?? "", filters.q!) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);
    filtered = scored.map((x) => x.e);
  } else {
    filtered = filtered.sort((a, b) => a.start_at.localeCompare(b.start_at));
  }

  const total = filtered.length;
  const offset = filters.offset ?? 0;
  const limit = filters.limit ?? 24;
  return { events: filtered.slice(offset, offset + limit), total };
}
