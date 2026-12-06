import { db } from "../db";
import type { Category, EventRow, Neighbourhood, Organizer, Season, Venue, Collection } from "@/types/models";

export function getEventBySlug(slug: string): EventRow | undefined {
  return db.prepare(`SELECT * FROM events WHERE slug = ?`).get(slug) as EventRow | undefined;
}

export function getEventById(id: string): EventRow | undefined {
  return db.prepare(`SELECT * FROM events WHERE id = ?`).get(id) as EventRow | undefined;
}

export function getVenue(id: string | null): Venue | undefined {
  if (!id) return undefined;
  return db.prepare(`SELECT * FROM venues WHERE id = ?`).get(id) as Venue | undefined;
}

export function getOrganizer(id: string | null): Organizer | undefined {
  if (!id) return undefined;
  return db.prepare(`SELECT * FROM organizers WHERE id = ?`).get(id) as Organizer | undefined;
}

export function getCategory(id: string | null): Category | undefined {
  if (!id) return undefined;
  return db.prepare(`SELECT * FROM categories WHERE id = ?`).get(id) as Category | undefined;
}

export function getCategoryBySlug(slug: string): Category | undefined {
  return db.prepare(`SELECT * FROM categories WHERE slug = ?`).get(slug) as Category | undefined;
}

export function getNeighbourhood(id: string | null): Neighbourhood | undefined {
  if (!id) return undefined;
  return db.prepare(`SELECT * FROM neighbourhoods WHERE id = ?`).get(id) as Neighbourhood | undefined;
}

export function getNeighbourhoodBySlug(slug: string): Neighbourhood | undefined {
  return db.prepare(`SELECT * FROM neighbourhoods WHERE slug = ?`).get(slug) as Neighbourhood | undefined;
}

export function listNeighbourhoods(): Neighbourhood[] {
  return db.prepare(`SELECT * FROM neighbourhoods ORDER BY name_en`).all() as Neighbourhood[];
}

export function listCategories(): Category[] {
  return db.prepare(`SELECT * FROM categories WHERE parent_id IS NULL ORDER BY name_en`).all() as Category[];
}

export function listSubcategories(parentId: string): Category[] {
  return db.prepare(`SELECT * FROM categories WHERE parent_id = ? ORDER BY name_en`).all(parentId) as Category[];
}

export function getVenueBySlugLikeId(id: string): Venue | undefined {
  return getVenue(id);
}

export function listVenues(): Venue[] {
  return db.prepare(`SELECT * FROM venues ORDER BY name_en`).all() as Venue[];
}

export function listOrganizers(): Organizer[] {
  return db.prepare(`SELECT * FROM organizers ORDER BY name_en`).all() as Organizer[];
}

export function getSeasonBySlug(slug: string): Season | undefined {
  return db.prepare(`SELECT * FROM seasons WHERE slug = ?`).get(slug) as Season | undefined;
}

export function listActiveSeasons(): Season[] {
  return db.prepare(`SELECT * FROM seasons WHERE active = 1`).all() as Season[];
}

export function listCollections(): Collection[] {
  return db.prepare(`SELECT * FROM collections WHERE active = 1 ORDER BY sort_order`).all() as Collection[];
}

export function getCollectionBySlug(slug: string): Collection | undefined {
  return db.prepare(`SELECT * FROM collections WHERE slug = ?`).get(slug) as Collection | undefined;
}

export function eventsAtVenue(venueId: string, excludeEventId?: string, limit = 5): EventRow[] {
  return db
    .prepare(
      `SELECT * FROM events WHERE venue_id = ? AND moderation_status = 'approved' AND id != ? AND start_at >= datetime('now') ORDER BY start_at LIMIT ?`
    )
    .all(venueId, excludeEventId ?? "", limit) as EventRow[];
}

export function eventsByOrganizer(organizerId: string, excludeEventId?: string, limit = 5): EventRow[] {
  return db
    .prepare(
      `SELECT * FROM events WHERE organizer_id = ? AND moderation_status = 'approved' AND id != ? AND start_at >= datetime('now') ORDER BY start_at LIMIT ?`
    )
    .all(organizerId, excludeEventId ?? "", limit) as EventRow[];
}

export function upcomingEvents(limit = 24): EventRow[] {
  return db
    .prepare(
      `SELECT * FROM events WHERE moderation_status = 'approved' AND start_at >= datetime('now', '-1 day') ORDER BY start_at LIMIT ?`
    )
    .all(limit) as EventRow[];
}

export function countModerationQueue(): { pending: number; flagged: number; duplicates: number } {
  const pending = (db.prepare(`SELECT COUNT(*) AS c FROM events WHERE moderation_status = 'pending'`).get() as { c: number }).c;
  const flagged = (db.prepare(`SELECT COUNT(*) AS c FROM events WHERE moderation_status = 'flagged'`).get() as { c: number }).c;
  const duplicates = (db.prepare(`SELECT COUNT(*) AS c FROM duplicate_candidates WHERE status = 'pending'`).get() as { c: number }).c;
  return { pending, flagged, duplicates };
}
