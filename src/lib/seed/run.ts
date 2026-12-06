import { db, newId, nowIso } from "../db";
import { NEIGHBOURHOODS, CATEGORIES, VENUES, ORGANIZERS } from "./reference-data";
import { generateDemoEvents, slugify } from "./generate";
import { buildSearchBody } from "../search/transliterate";
import { scanForDuplicates } from "../dedup";
import { APP_CONFIG } from "@/config/app";

function resetTables() {
  const tables = [
    "events_fts", "event_history", "duplicate_candidates", "events",
    "sources", "collections", "seasons", "venues", "organizers",
    "categories", "neighbourhoods", "curator_submissions", "email_submissions",
    "users", "reports",
  ];
  for (const t of tables) db.exec(`DELETE FROM ${t}`);
}

function addDays(base: Date, days: number): Date {
  const d = new Date(base);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

// Chennai is UTC+5:30 year-round (no DST) — convert a local Asia/Kolkata
// wall-clock time to the UTC instant stored in the database.
function kolkataToUtcIso(year: number, month: number, day: number, hour: number, minute: number): string {
  const utcMillis = Date.UTC(year, month, day, hour, minute) - 5.5 * 60 * 60 * 1000;
  return new Date(utcMillis).toISOString();
}

export function seed() {
  resetTables();
  const now = new Date();

  // Neighbourhoods
  const neighbourhoodIds = new Map<string, string>();
  const insNeigh = db.prepare(
    `INSERT INTO neighbourhoods (id, slug, name_en, name_ta) VALUES (?, ?, ?, ?)`
  );
  for (const n of NEIGHBOURHOODS) {
    const id = newId("nbh");
    insNeigh.run(id, n.slug, n.name_en, n.name_ta);
    neighbourhoodIds.set(n.slug, id);
  }

  // Categories (with subcategories)
  const categoryIds = new Map<string, string>();
  const insCat = db.prepare(
    `INSERT INTO categories (id, slug, name_en, name_ta, parent_id) VALUES (?, ?, ?, ?, ?)`
  );
  for (const c of CATEGORIES) {
    const id = newId("cat");
    insCat.run(id, c.slug, c.name_en, c.name_ta, null);
    categoryIds.set(c.slug, id);
    for (const sub of c.subcategories ?? []) {
      const subId = newId("cat");
      insCat.run(subId, `${c.slug}-${sub.slug}`, sub.name_en, sub.name_ta, id);
      categoryIds.set(`${c.slug}/${sub.slug}`, subId);
    }
  }

  // Venues
  const venueIds = new Map<string, string>();
  const insVenue = db.prepare(
    `INSERT INTO venues (id, name_en, name_ta, aliases, address, lat, lng, neighbourhood_id, nearest_metro, nearest_bus, geocode_source, geocode_confidence, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const v of VENUES) {
    const id = newId("venue");
    insVenue.run(
      id, v.name_en, v.name_ta ?? null, JSON.stringify([v.name_en]), v.address, v.lat, v.lng,
      neighbourhoodIds.get(v.neighbourhood) ?? null, v.nearest_metro ?? null, v.nearest_bus ?? null,
      "manual", 0.95, nowIso()
    );
    venueIds.set(v.key, id);
  }

  // Organizers
  const organizerIds = new Map<string, string>();
  const insOrg = db.prepare(
    `INSERT INTO organizers (id, user_id, name_en, name_ta, email, phone, website, domain, social_url, bio_en, bio_ta, verification_level, contact_visible, created_at)
     VALUES (?, NULL, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, ?, 0, ?)`
  );
  for (const o of ORGANIZERS) {
    const id = newId("org");
    const email = o.domain ? `events@${o.domain}` : `${slugify(o.name_en)}@example-mail.nigazhvu.in`;
    insOrg.run(id, o.name_en, o.name_ta, email, "+91-44-0000-0000", o.domain ? `https://${o.domain}` : null, o.domain, o.verification_level, nowIso());
    organizerIds.set(o.key, id);
  }

  // Seasons — Margazhi is config-driven, like any other season.
  const margazhiId = newId("season");
  db.prepare(
    `INSERT INTO seasons (id, slug, name_en, name_ta, description_en, description_ta, starts_on, ends_on, config, active)
     VALUES (?, 'margazhi', 'Margazhi season', 'மார்கழி பருவம்', ?, ?, ?, ?, ?, 1)`
  ).run(
    margazhiId,
    "Chennai's December–January Carnatic music and dance season, across sabhas citywide.",
    "சென்னையின் டிசம்பர்-ஜனவரி கர்நாடக இசை மற்றும் நடனப் பருவம்.",
    `${now.getFullYear()}-12-01`,
    `${now.getFullYear() + 1}-01-31`,
    JSON.stringify({ groupBy: ["sabha", "artist", "art_form"], sessionWindows: ["morning", "evening"] })
  );

  // Collections (config-driven, including other seasonal ones as examples)
  const insColl = db.prepare(
    `INSERT INTO collections (id, slug, name_en, name_ta, description_en, description_ta, filter_json, season_id, sort_order, active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );
  insColl.run(newId("coll"), "free-this-weekend", "Free this weekend", "இந்த வார இறுதி இலவசம்", null, null, JSON.stringify({ price_type: "free", date: "this_weekend" }), null, 1);
  insColl.run(newId("coll"), "student-friendly", "Student-friendly", "மாணவர்களுக்கு ஏற்றது", null, null, JSON.stringify({ price_max: 300 }), null, 2);
  insColl.run(newId("coll"), "family-and-kids", "Family and kids", "குடும்பம் & குழந்தைகள்", null, null, JSON.stringify({ category: "kids-family" }), null, 3);
  insColl.run(newId("coll"), "for-beginners", "For beginners", "தொடக்கநிலையாளர்களுக்கு", null, null, JSON.stringify({ tags: ["workshop"] }), null, 4);
  insColl.run(newId("coll"), "margazhi-season", "Margazhi season", "மார்கழி பருவம்", null, null, JSON.stringify({ season: "margazhi" }), margazhiId, 0);

  // Events
  const insEvent = db.prepare(`
    INSERT INTO events (
      id, uid, slug, title_en, title_ta, description_en, description_ta,
      category_id, subcategory_id, art_form, tags, organizer_id, venue_id,
      online, stream_url, start_at, end_at, all_day, timezone,
      recurrence_rule, recurrence_exceptions, recurrence_id, parent_event_id,
      price_type, price_min, price_max, currency, ticket_url, languages,
      age_suitability, accessibility, capacity, status, image_path, image_credit,
      image_permission, source_type, source_id, source_url, curator_id,
      confidence, verification_state, moderation_status, season_id,
      weather_dependent, sequence, interested_count, created_at, updated_at
    ) VALUES (
      @id, @uid, @slug, @title_en, @title_ta, @description_en, @description_ta,
      @category_id, @subcategory_id, @art_form, @tags, @organizer_id, @venue_id,
      @online, @stream_url, @start_at, @end_at, @all_day, @timezone,
      @recurrence_rule, @recurrence_exceptions, @recurrence_id, @parent_event_id,
      @price_type, @price_min, @price_max, @currency, @ticket_url, @languages,
      @age_suitability, @accessibility, @capacity, @status, @image_path, @image_credit,
      @image_permission, @source_type, @source_id, @source_url, @curator_id,
      @confidence, @verification_state, @moderation_status, @season_id,
      @weather_dependent, @sequence, @interested_count, @created_at, @updated_at
    )
  `);
  const insFts = db.prepare(`INSERT INTO events_fts (event_id, body) VALUES (?, ?)`);

  const generated = generateDemoEvents();
  let counter = 0;
  for (const g of generated) {
    counter += 1;
    const id = newId("evt");
    const uid = `${id}@${new URL(APP_CONFIG.siteUrl).hostname}`;
    const startDate = addDays(now, g.startOffsetDays);
    const startIso = kolkataToUtcIso(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate(), g.startHour, g.startMinute);
    const endIso = new Date(new Date(startIso).getTime() + g.durationHours * 3600_000).toISOString();
    const slug = `${slugify(g.title_en)}-${counter}`;
    const categoryId = categoryIds.get(g.categorySlug) ?? null;
    const subcategoryId = g.subcategorySlug ? categoryIds.get(`${g.categorySlug}/${g.subcategorySlug}`) ?? null : null;
    const seasonId = g.seasonSlug === "margazhi" ? margazhiId : null;

    insEvent.run({
      id, uid, slug,
      title_en: g.title_en, title_ta: g.title_ta,
      description_en: g.description_en, description_ta: g.description_ta,
      category_id: categoryId, subcategory_id: subcategoryId, art_form: g.art_form ?? null,
      tags: JSON.stringify([...g.tags, "demo-data"]),
      organizer_id: organizerIds.get(g.organizerKey) ?? null,
      venue_id: g.online ? null : venueIds.get(g.venueKey) ?? null,
      online: g.online ? 1 : 0, stream_url: null,
      start_at: startIso, end_at: endIso, all_day: g.all_day ? 1 : 0, timezone: "Asia/Kolkata",
      recurrence_rule: g.recurrence_rule ?? null, recurrence_exceptions: "[]",
      recurrence_id: null, parent_event_id: null,
      price_type: g.price_type, price_min: g.price_min ?? null, price_max: g.price_max ?? null,
      currency: "INR", ticket_url: g.ticket_url ?? null, languages: JSON.stringify(g.languages),
      age_suitability: g.age_suitability, accessibility: JSON.stringify(g.accessibility),
      capacity: null, status: g.status ?? "scheduled", image_path: null, image_credit: null,
      image_permission: null, source_type: g.source_type, source_id: null,
      source_url: g.source_type === "feed" ? "https://example-sabha.in/events.ics" : null,
      curator_id: null, confidence: g.confidence, verification_state: g.verification_state,
      moderation_status: g.moderation_status, season_id: seasonId,
      weather_dependent: g.weather_dependent ? 1 : 0, sequence: 0, interested_count: Math.floor(Math.random() * 40),
      created_at: nowIso(), updated_at: nowIso(),
    });

    const venue = VENUES.find((v) => v.key === g.venueKey);
    insFts.run(id, buildSearchBody({
      title_en: g.title_en, title_ta: g.title_ta,
      description_en: g.description_en, description_ta: g.description_ta,
      venue_en: venue?.name_en, venue_ta: venue?.name_ta,
      tags: g.tags, art_form: g.art_form,
    }));
  }

  // A couple of permitted feed sources (recorded permission), for the importer UI.
  const insSource = db.prepare(`
    INSERT INTO sources (id, name, type, url, organizer_id, permission_recorded, permission_note, event_count, created_at)
    VALUES (?, ?, ?, ?, ?, 1, ?, 0, ?)
  `);
  insSource.run(newId("src"), "Margazhi Sabha Federation — season ICS", "ics", "https://example-sabha.in/events.ics", organizerIds.get("margazhi-sabha-federation") ?? null, "Permission recorded via email from the federation's secretary, 2026-10-02. See /admin/sources for the note.", nowIso());
  insSource.run(newId("src"), "Chennai Tech Guild — meetup RSS", "rss", "https://example-techguild.in/events.rss", organizerIds.get("chennai-tech-guild") ?? null, "Organizer opted in via the claimed-organization dashboard, 2026-11-10.", nowIso());

  // Demo admin/moderator accounts — sign in via /auth/login with these
  // addresses, then enter the code logged to the server console (or shown
  // on-screen in dev mode).
  const insUser = db.prepare(`INSERT INTO users (id, email, role, display_name, created_at) VALUES (?, ?, ?, ?, ?)`);
  insUser.run(newId("user"), "admin@nigazhvu.in", "admin", "Admin", nowIso());
  insUser.run(newId("user"), "moderator@nigazhvu.in", "moderator", "Moderator", nowIso());

  const dupResult = scanForDuplicates();

  console.log(
    `Seeded ${generated.length} demo events, ${VENUES.length} venues, ${ORGANIZERS.length} organizers, ${NEIGHBOURHOODS.length} neighbourhoods.`
  );
  console.log(`Duplicate scan: ${dupResult.found} candidate pairs found among ${dupResult.scanned} events.`);
  console.log(`Demo accounts: admin@nigazhvu.in (admin), moderator@nigazhvu.in (moderator) — sign in with the OTP flow.`);
}

if (require.main === module) {
  seed();
}
