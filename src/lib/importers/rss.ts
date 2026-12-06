import { XMLParser } from "fast-xml-parser";
import { db, newId, nowIso } from "../db";
import { fetchFeedPolitely } from "./ssrf";
import { buildSearchBody } from "../search/transliterate";
import type { Source } from "@/types/models";
import type { ImportResult } from "./ics";

/**
 * RSS items rarely carry structured event fields (venue, start time) — just
 * a title, link, and publish date. We import them as low-confidence stubs
 * (a human fills in the actual date/venue in the moderation queue) rather
 * than guessing the publish date is the event date.
 */
export async function importRssSource(source: Source): Promise<ImportResult> {
  const result: ImportResult = { imported: 0, updated: 0, cancelled: 0, errors: [] };
  const fetched = await fetchFeedPolitely(source.url, { etag: source.etag, lastModified: source.last_modified });
  db.prepare(`UPDATE sources SET last_fetch_at = ?, last_status = ? WHERE id = ?`).run(nowIso(), String(fetched.status), source.id);
  if (fetched.notModified) return result;
  if (fetched.status >= 400) {
    result.errors.push(`HTTP ${fetched.status}`);
    db.prepare(`UPDATE sources SET last_error = ?, error_count = error_count + 1 WHERE id = ?`).run(`HTTP ${fetched.status}`, source.id);
    return result;
  }

  let items: { title?: string; link?: string; description?: string; pubDate?: string }[] = [];
  try {
    const parser = new XMLParser({ ignoreAttributes: false });
    const doc = parser.parse(fetched.body);
    const rawItems = doc?.rss?.channel?.item ?? doc?.feed?.entry ?? [];
    items = Array.isArray(rawItems) ? rawItems : [rawItems];
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Invalid RSS/XML";
    result.errors.push(msg);
    db.prepare(`UPDATE sources SET last_error = ?, error_count = error_count + 1 WHERE id = ?`).run(msg, source.id);
    return result;
  }

  const insertFts = db.prepare(`INSERT OR REPLACE INTO events_fts (event_id, body) VALUES (?, ?)`);
  for (const item of items) {
    if (!item.title || !item.link) continue;
    const externalUid = `${source.id}:${item.link}`;
    const existing = db.prepare(`SELECT id FROM events WHERE uid = ?`).get(externalUid) as { id: string } | undefined;
    const placeholderStart = item.pubDate ? new Date(item.pubDate).toISOString() : nowIso();
    if (existing) continue; // RSS items rarely change in place; avoid clobbering a moderator's manual date fix.

    const id = newId("evt");
    const slug = `${item.title.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-")}-${id.slice(-6)}`;
    db.prepare(`
      INSERT INTO events (
        id, uid, slug, title_en, description_en, tags, online, start_at, all_day, timezone,
        price_type, languages, age_suitability, accessibility, status, source_type, source_id, source_url,
        confidence, verification_state, moderation_status, sequence, interested_count, created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, '["needs-date-confirmation"]', 0, ?, 0, 'Asia/Kolkata',
        'free', '[]', 'all_ages', '{}', 'scheduled', 'feed', ?, ?,
        0.3, 'needs_review', 'pending', 0, 0, ?, ?
      )
    `).run(id, externalUid, slug, item.title, item.description ?? null, placeholderStart, source.id, item.link, nowIso(), nowIso());
    insertFts.run(id, buildSearchBody({ title_en: item.title, description_en: item.description ?? "" }));
    result.imported++;
  }

  db.prepare(`UPDATE sources SET etag = ?, last_modified = ?, event_count = ?, last_error = NULL WHERE id = ?`).run(
    fetched.etag, fetched.lastModified, items.length, source.id
  );
  return result;
}
