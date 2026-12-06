import { describe, it, expect, beforeAll } from "vitest";
import { db, newId, nowIso } from "@/lib/db";
import { searchEvents } from "@/lib/search";
import { buildSearchBody } from "@/lib/search/transliterate";

function insertEvent(opts: {
  titleEn: string;
  titleTa?: string | null;
  categoryId?: string | null;
  venueId?: string | null;
  priceType?: "free" | "paid" | "donation";
  startAt?: string;
  languages?: string[];
}) {
  const id = newId("evt");
  db.prepare(`
    INSERT INTO events (
      id, uid, slug, title_en, title_ta, tags, category_id, venue_id, online, start_at, all_day, timezone,
      price_type, languages, age_suitability, accessibility, status, source_type, confidence,
      verification_state, moderation_status, sequence, interested_count, created_at, updated_at
    ) VALUES (
      @id, @id, @id, @title_en, @title_ta, '[]', @category_id, @venue_id, 0, @start_at, 0, 'Asia/Kolkata',
      @price_type, @languages, 'all_ages', '{}', 'scheduled', 'demo', 1,
      'confirmed', 'approved', 0, 0, @now, @now
    )
  `).run({
    id,
    title_en: opts.titleEn,
    title_ta: opts.titleTa ?? null,
    category_id: opts.categoryId ?? null,
    venue_id: opts.venueId ?? null,
    start_at: opts.startAt ?? "2026-12-24T12:00:00.000Z",
    price_type: opts.priceType ?? "free",
    languages: JSON.stringify(opts.languages ?? []),
    now: nowIso(),
  });
  db.prepare(`INSERT INTO events_fts (event_id, body) VALUES (?, ?)`).run(
    id,
    buildSearchBody({ title_en: opts.titleEn, title_ta: opts.titleTa })
  );
  return id;
}

let categoryId: string;
let venueId: string;

beforeAll(() => {
  categoryId = newId("cat");
  db.prepare(`INSERT INTO categories (id, slug, name_en, name_ta) VALUES (?, 'music', 'Music', 'இசை')`).run(categoryId);
  venueId = newId("venue");
  db.prepare(`INSERT INTO venues (id, name_en, aliases, created_at) VALUES (?, 'Music Academy', '[]', ?)`).run(venueId, nowIso());

  insertEvent({ titleEn: "Sikkil Gurucharan Carnatic Kutcheri", titleTa: "சிக்கில் குருசரண் கச்சேரி", categoryId, venueId, priceType: "paid" });
  insertEvent({ titleEn: "Indie rock concert", categoryId });
  insertEvent({ titleEn: "Intro to React workshop" });
  insertEvent({ titleEn: "React bootcamp for beginners" });
});

describe("search — Tamil / English / transliteration", () => {
  it("matches a Tamil-titled event by its romanized English query ('kutcheri')", () => {
    const { events } = searchEvents({ q: "kutcheri" });
    expect(events.some((e) => e.title_ta === "சிக்கில் குருசரண் கச்சேரி")).toBe(true);
  });

  it("matches 'concert' against events tagged as kutcheri via the synonym dictionary", () => {
    const { events } = searchEvents({ q: "concert" });
    const titles = events.map((e) => e.title_en);
    expect(titles).toContain("Sikkil Gurucharan Carnatic Kutcheri");
    expect(titles).toContain("Indie rock concert");
  });

  it("matches 'workshop' against a 'bootcamp'-titled event via synonym expansion", () => {
    const { events } = searchEvents({ q: "workshop" });
    const titles = events.map((e) => e.title_en);
    expect(titles).toContain("Intro to React workshop");
    expect(titles).toContain("React bootcamp for beginners");
  });

  it("tolerates a typo via trigram similarity ('consert' ~ 'concert')", () => {
    const { events } = searchEvents({ q: "consert" });
    expect(events.map((e) => e.title_en)).toContain("Indie rock concert");
  });

  it("returns nothing for a query with no close match", () => {
    const { events } = searchEvents({ q: "xyzzyplumbus" });
    expect(events).toHaveLength(0);
  });
});

describe("search — filters", () => {
  it("filters by category slug", () => {
    const { events } = searchEvents({ category: "music" });
    expect(events.every((e) => e.category_id === categoryId)).toBe(true);
    expect(events.length).toBeGreaterThanOrEqual(2);
  });

  it("filters by price type", () => {
    const { events } = searchEvents({ priceType: "paid" });
    expect(events.every((e) => e.price_type === "paid")).toBe(true);
  });

  it("filters by venue", () => {
    const { events } = searchEvents({ venueId });
    expect(events.every((e) => e.venue_id === venueId)).toBe(true);
  });

  it("excludes non-approved events by default", () => {
    const id = insertEvent({ titleEn: "Pending event" });
    db.prepare(`UPDATE events SET moderation_status = 'pending' WHERE id = ?`).run(id);
    const { events } = searchEvents({});
    expect(events.some((e) => e.id === id)).toBe(false);
    const { events: withPending } = searchEvents({ includeNonApproved: true });
    expect(withPending.some((e) => e.id === id)).toBe(true);
  });
});
