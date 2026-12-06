import { db, newId, nowIso } from "../db";
import { fetchFeedPolitely } from "./ssrf";
import { buildSearchBody } from "../search/transliterate";
import type { Source } from "@/types/models";
import type { ImportResult } from "./ics";

interface SchemaEvent {
  "@type"?: string | string[];
  name?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  eventStatus?: string;
  location?: { name?: string } | { name?: string }[];
  url?: string;
  offers?: { price?: string | number } | { price?: string | number }[];
}

function extractJsonLdEvents(html: string): SchemaEvent[] {
  const events: SchemaEvent[] = [];
  const scriptRe = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = scriptRe.exec(html))) {
    try {
      const parsed = JSON.parse(m[1]);
      const candidates = Array.isArray(parsed) ? parsed : [parsed];
      for (const c of candidates) {
        const graph = c["@graph"] ?? [c];
        for (const node of Array.isArray(graph) ? graph : [graph]) {
          const types = Array.isArray(node["@type"]) ? node["@type"] : [node["@type"]];
          if (types.includes("Event")) events.push(node);
        }
      }
    } catch {
      // Malformed JSON-LD on the page — skip this block, keep scanning.
    }
  }
  return events;
}

function mapStatus(s: string | undefined): "scheduled" | "cancelled" | "postponed" | "rescheduled" {
  if (!s) return "scheduled";
  if (s.includes("Cancelled")) return "cancelled";
  if (s.includes("Postponed")) return "postponed";
  if (s.includes("Rescheduled")) return "rescheduled";
  return "scheduled";
}

function locationName(loc: SchemaEvent["location"]): string | null {
  if (!loc) return null;
  const first = Array.isArray(loc) ? loc[0] : loc;
  return first?.name ?? null;
}

/**
 * Imports schema.org Event JSON-LD blocks found on a permitted page
 * (single URL per source — a sitemap-driven crawl of many pages is a
 * possible future extension, intentionally out of scope here to keep the
 * SSRF/rate-limit surface small for this build).
 */
export async function importJsonLdSource(source: Source): Promise<ImportResult> {
  const result: ImportResult = { imported: 0, updated: 0, cancelled: 0, errors: [] };
  const fetched = await fetchFeedPolitely(source.url, { etag: source.etag, lastModified: source.last_modified });
  db.prepare(`UPDATE sources SET last_fetch_at = ?, last_status = ? WHERE id = ?`).run(nowIso(), String(fetched.status), source.id);
  if (fetched.notModified) return result;
  if (fetched.status >= 400) {
    result.errors.push(`HTTP ${fetched.status}`);
    db.prepare(`UPDATE sources SET last_error = ?, error_count = error_count + 1 WHERE id = ?`).run(`HTTP ${fetched.status}`, source.id);
    return result;
  }

  const events = extractJsonLdEvents(fetched.body);
  const insertFts = db.prepare(`INSERT OR REPLACE INTO events_fts (event_id, body) VALUES (?, ?)`);

  for (const ev of events) {
    if (!ev.name || !ev.startDate) continue;
    const externalUid = `${source.id}:${ev.url ?? ev.name}:${ev.startDate}`;
    const existing = db.prepare(`SELECT id FROM events WHERE uid = ?`).get(externalUid) as { id: string } | undefined;
    const venueName = locationName(ev.location);
    const venueId = venueName
      ? ((db.prepare(`SELECT id FROM venues WHERE name_en = ?`).get(venueName) as { id: string } | undefined)?.id ??
        (() => {
          const id = newId("venue");
          db.prepare(`INSERT INTO venues (id, name_en, aliases, geocode_source, created_at) VALUES (?, ?, '[]', 'manual', ?)`).run(id, venueName, nowIso());
          return id;
        })())
      : null;
    const status = mapStatus(ev.eventStatus);

    if (existing) {
      db.prepare(
        `UPDATE events SET title_en = ?, description_en = ?, start_at = ?, end_at = ?, venue_id = ?, status = ?, sequence = sequence + 1, updated_at = ?, verification_state = 'needs_review' WHERE id = ?`
      ).run(ev.name, ev.description ?? null, new Date(ev.startDate).toISOString(), ev.endDate ? new Date(ev.endDate).toISOString() : null, venueId, status, nowIso(), existing.id);
      result.updated++;
      continue;
    }

    const id = newId("evt");
    const slug = `${ev.name.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-")}-${id.slice(-6)}`;
    db.prepare(`
      INSERT INTO events (
        id, uid, slug, title_en, description_en, tags, venue_id, online, start_at, end_at, all_day, timezone,
        price_type, languages, age_suitability, accessibility, status, source_type, source_id, source_url,
        confidence, verification_state, moderation_status, sequence, interested_count, created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, '[]', ?, 0, ?, ?, 0, 'Asia/Kolkata',
        'free', '[]', 'all_ages', '{}', ?, 'feed', ?, ?,
        0.85, 'needs_review', 'pending', 0, 0, ?, ?
      )
    `).run(id, externalUid, slug, ev.name, ev.description ?? null, venueId, new Date(ev.startDate).toISOString(), ev.endDate ? new Date(ev.endDate).toISOString() : null, status, source.id, ev.url ?? source.url, nowIso(), nowIso());
    insertFts.run(id, buildSearchBody({ title_en: ev.name, description_en: ev.description ?? "", venue_en: venueName ?? undefined }));
    result.imported++;
  }

  db.prepare(`UPDATE sources SET etag = ?, last_modified = ?, event_count = ?, last_error = NULL WHERE id = ?`).run(
    fetched.etag, fetched.lastModified, events.length, source.id
  );
  return result;
}
