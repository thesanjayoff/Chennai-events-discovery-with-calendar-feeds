import { db, newId, nowIso } from "../db";
import { romanizeTamil } from "../search/transliterate";
import type { EventRow } from "@/types/models";

// Stripped before comparing titles: generic enough (shared across many
// unrelated events in the same category) that counting them inflates
// similarity between events that just happen to be in the same genre
// ("Community tree-planting drive" vs "Community beach clean-up").
const GENERIC_TITLE_WORDS = new Set([
  "community", "carnatic", "vocal", "kutcheri", "workshop", "recital", "bharatanatyam",
  "festival", "meetup", "the", "a", "an", "and", "of", "for", "sample",
]);

function normalizeTitle(event: Pick<EventRow, "title_en" | "title_ta">): string {
  const parts = [event.title_en, event.title_ta ? romanizeTamil(event.title_ta) : ""].filter(Boolean);
  const words = parts
    .join(" ")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !GENERIC_TITLE_WORDS.has(w));
  return words.join(" ");
}

function trigrams(s: string): Set<string> {
  const grams = new Set<string>();
  for (let i = 0; i <= s.length - 3; i++) grams.add(s.slice(i, i + 3));
  return grams;
}

function diceCoefficient(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let overlap = 0;
  for (const g of a) if (b.has(g)) overlap++;
  return (2 * overlap) / (a.size + b.size);
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export interface DuplicateScore {
  score: number;
  reasons: string[];
}

/**
 * Fuzzy duplicate score for a pair of events: title similarity (trigram
 * Dice, over normalized + Tamil-romanized text so "Sikkil Gurucharan
 * Kutcheri" and "Sri Sikkil Gurucharan Kutcheri @ Music Academy" score
 * highly), same-day start time, and venue match by id or geographic
 * proximity (<300m). Organizer match is a smaller signal since the same
 * organizer legitimately runs many different events.
 */
export function scoreDuplicate(
  a: EventRow & { venue_lat?: number | null; venue_lng?: number | null },
  b: EventRow & { venue_lat?: number | null; venue_lng?: number | null }
): DuplicateScore {
  const reasons: string[] = [];
  let score = 0;

  const titleSim = diceCoefficient(trigrams(normalizeTitle(a)), trigrams(normalizeTitle(b)));
  score += titleSim * 0.55;
  if (titleSim > 0.5) reasons.push(`title similarity ${(titleSim * 100).toFixed(0)}%`);

  // Same day/venue only means much when the titles are also at least
  // somewhat distinctively similar — otherwise two unrelated events that
  // happen to share a category and a popular venue (e.g. two different
  // community drives at the same beach) would score as likely duplicates.
  const corroborationWeight = titleSim >= 0.35 ? 1 : 0.3;

  const aStart = new Date(a.start_at).getTime();
  const bStart = new Date(b.start_at).getTime();
  const hoursApart = Math.abs(aStart - bStart) / 3600_000;
  if (hoursApart <= 2) {
    score += 0.3 * corroborationWeight;
    reasons.push("same start time (within 2h)");
  } else if (hoursApart <= 24) {
    score += 0.12 * corroborationWeight;
    reasons.push("same day");
  }

  if (a.venue_id && b.venue_id && a.venue_id === b.venue_id) {
    score += 0.15 * corroborationWeight;
    reasons.push("same venue");
  } else if (a.venue_lat && a.venue_lng && b.venue_lat && b.venue_lng) {
    const km = haversineKm(a.venue_lat, a.venue_lng, b.venue_lat, b.venue_lng);
    if (km < 0.3) {
      score += 0.1 * corroborationWeight;
      reasons.push("venues within 300m");
    }
  }

  if (a.organizer_id && b.organizer_id && a.organizer_id === b.organizer_id) {
    score += 0.05;
  }

  return { score: Math.min(1, score), reasons };
}

const CANDIDATE_THRESHOLD = 0.6;

/** Scans not-yet-rejected events within a rolling window and records fuzzy duplicate pairs for review. Organizer-confirmed data always wins in the merge UI, never auto-merged. */
export function scanForDuplicates(windowDays = 120): { scanned: number; found: number } {
  const rows = db
    .prepare(
      `SELECT e.*, v.lat AS venue_lat, v.lng AS venue_lng FROM events e
       LEFT JOIN venues v ON v.id = e.venue_id
       WHERE e.moderation_status != 'rejected' AND e.status != 'cancelled'
         AND e.start_at BETWEEN datetime('now', '-7 days') AND datetime('now', '+' || ? || ' days')
       ORDER BY e.start_at`
    )
    .all(windowDays) as (EventRow & { venue_lat: number | null; venue_lng: number | null })[];

  const existingPairs = new Set(
    (db.prepare(`SELECT event_a_id, event_b_id FROM duplicate_candidates`).all() as { event_a_id: string; event_b_id: string }[]).map(
      (p) => `${p.event_a_id}:${p.event_b_id}`
    )
  );

  const insert = db.prepare(
    `INSERT INTO duplicate_candidates (id, event_a_id, event_b_id, score, reasons, status, created_at) VALUES (?, ?, ?, ?, ?, 'pending', ?)`
  );

  let found = 0;
  // Only compare events within a few days of each other (sorted by start_at, small sliding window) to stay roughly O(n).
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      const a = rows[i], b = rows[j];
      if (new Date(b.start_at).getTime() - new Date(a.start_at).getTime() > 24 * 3600_000) break;
      if (a.id === b.id) continue;
      const key1 = `${a.id}:${b.id}`;
      const key2 = `${b.id}:${a.id}`;
      if (existingPairs.has(key1) || existingPairs.has(key2)) continue;
      const { score, reasons } = scoreDuplicate(a, b);
      if (score >= CANDIDATE_THRESHOLD) {
        insert.run(newId("dup"), a.id, b.id, score, JSON.stringify(reasons), nowIso());
        existingPairs.add(key1);
        found++;
      }
    }
  }
  return { scanned: rows.length, found };
}
