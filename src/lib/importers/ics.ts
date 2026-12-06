import ICAL from "ical.js";
import { db, newId, nowIso } from "../db";
import { fetchFeedPolitely } from "./ssrf";
import { buildSearchBody } from "../search/transliterate";
import type { Source } from "@/types/models";

export interface ImportResult {
  imported: number;
  updated: number;
  cancelled: number;
  errors: string[];
}

function mapStatus(icalStatus: string | null): "scheduled" | "cancelled" | "postponed" {
  if (icalStatus === "CANCELLED") return "cancelled";
  if (icalStatus === "TENTATIVE") return "postponed";
  return "scheduled";
}

function findOrCreateVenueByName(name: string | null): string | null {
  if (!name) return null;
  const existing = db.prepare(`SELECT id FROM venues WHERE name_en = ?`).get(name) as { id: string } | undefined;
  if (existing) return existing.id;
  const id = newId("venue");
  db.prepare(`INSERT INTO venues (id, name_en, aliases, geocode_source, created_at) VALUES (?, ?, '[]', 'manual', ?)`).run(id, name, nowIso());
  return id;
}

/**
 * Imports one ICS source. Events are matched across re-fetches by the
 * *feed's own* UID (prefixed per-source, so two feeds can't collide on the
 * same literal UID) — this is what makes updates (time changes,
 * cancellations) land on the same row instead of creating duplicates.
 * Everything lands at moderation_status='pending'/verification_state
 * 'needs_review' per the "accuracy over volume" rule: nothing from an
 * automated import publishes without a human looking at it first.
 */
export async function importIcsSource(source: Source): Promise<ImportResult> {
  const result: ImportResult = { imported: 0, updated: 0, cancelled: 0, errors: [] };

  const fetched = await fetchFeedPolitely(source.url, { etag: source.etag, lastModified: source.last_modified });
  db.prepare(`UPDATE sources SET last_fetch_at = ?, last_status = ? WHERE id = ?`).run(nowIso(), String(fetched.status), source.id);

  if (fetched.notModified) return result;
  if (fetched.status >= 400) {
    result.errors.push(`HTTP ${fetched.status}`);
    db.prepare(`UPDATE sources SET last_error = ?, error_count = error_count + 1 WHERE id = ?`).run(`HTTP ${fetched.status}`, source.id);
    return result;
  }

  let comp: ICAL.Component;
  try {
    const jcal = ICAL.parse(fetched.body);
    comp = new ICAL.Component(jcal);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Invalid ICS";
    result.errors.push(msg);
    db.prepare(`UPDATE sources SET last_error = ?, error_count = error_count + 1 WHERE id = ?`).run(msg, source.id);
    return result;
  }

  const vevents = comp.getAllSubcomponents("vevent");
  const insertFts = db.prepare(`INSERT OR REPLACE INTO events_fts (event_id, body) VALUES (?, ?)`);

  for (const vevent of vevents) {
    try {
      const event = new ICAL.Event(vevent);
      const externalUid = `${source.id}:${event.uid}`; // namespaced, so different sources never collide
      const start = event.startDate?.toJSDate()?.toISOString();
      const end = event.endDate?.toJSDate()?.toISOString();
      if (!start) continue;

      const statusProp = vevent.getFirstPropertyValue("status") as string | null;
      const status = mapStatus(statusProp);
      const venueId = findOrCreateVenueByName(event.location || null);
      const existing = db.prepare(`SELECT id, moderation_status, sequence FROM events WHERE uid = ?`).get(externalUid) as
        | { id: string; moderation_status: string; sequence: number }
        | undefined;

      if (existing) {
        db.prepare(
          `UPDATE events SET title_en = ?, description_en = ?, start_at = ?, end_at = ?, venue_id = ?, status = ?, sequence = sequence + 1, updated_at = ?, moderation_status = CASE WHEN moderation_status = 'rejected' THEN 'rejected' ELSE 'pending' END, verification_state = 'needs_review' WHERE id = ?`
        ).run(event.summary ?? "Untitled", event.description ?? null, start, end ?? null, venueId, status, nowIso(), existing.id);
        insertFts.run(existing.id, buildSearchBody({ title_en: event.summary ?? "", description_en: event.description ?? "", venue_en: event.location ?? "" }));
        if (status === "cancelled") result.cancelled++;
        else result.updated++;
      } else {
        const id = newId("evt");
        const slug = `${(event.summary || "event").toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-")}-${id.slice(-6)}`;
        db.prepare(`
          INSERT INTO events (
            id, uid, slug, title_en, description_en, tags, venue_id, online, start_at, end_at, all_day, timezone,
            price_type, languages, age_suitability, accessibility, status, source_type, source_id, source_url,
            confidence, verification_state, moderation_status, sequence, interested_count, created_at, updated_at
          ) VALUES (
            ?, ?, ?, ?, ?, '[]', ?, 0, ?, ?, 0, 'Asia/Kolkata',
            'free', '[]', 'all_ages', '{}', ?, 'feed', ?, ?,
            0.75, 'needs_review', 'pending', 0, 0, ?, ?
          )
        `).run(id, externalUid, slug, event.summary ?? "Untitled", event.description ?? null, venueId, start, end ?? null, status, source.id, source.url, nowIso(), nowIso());
        insertFts.run(id, buildSearchBody({ title_en: event.summary ?? "", description_en: event.description ?? "", venue_en: event.location ?? "" }));
        result.imported++;
      }
    } catch (e) {
      result.errors.push(e instanceof Error ? e.message : "Unknown error parsing an event");
    }
  }

  db.prepare(`UPDATE sources SET etag = ?, last_modified = ?, event_count = ?, last_error = NULL WHERE id = ?`).run(
    fetched.etag, fetched.lastModified, vevents.length, source.id
  );

  return result;
}
