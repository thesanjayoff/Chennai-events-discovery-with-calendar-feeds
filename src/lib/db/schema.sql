-- Nigazhvu data model. SQLite, accessed directly via better-sqlite3 (no ORM).
-- Times are stored as ISO-8601 UTC strings; Asia/Kolkata is applied at render/feed time.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS neighbourhoods (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL,
  parent_id TEXT REFERENCES categories(id)
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  phone TEXT UNIQUE,
  role TEXT NOT NULL DEFAULT 'user', -- user | organizer | curator | moderator | admin
  display_name TEXT,
  created_at TEXT NOT NULL,
  disabled INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS organizers (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id),
  name_en TEXT NOT NULL,
  name_ta TEXT,
  email TEXT,
  phone TEXT,
  website TEXT,
  domain TEXT,
  social_url TEXT,
  bio_en TEXT,
  bio_ta TEXT,
  verification_level TEXT NOT NULL DEFAULT 'unverified', -- unverified | email_verified | verified_org | trusted_partner
  contact_visible INTEGER NOT NULL DEFAULT 0,
  flagged_reason TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS venues (
  id TEXT PRIMARY KEY,
  name_en TEXT NOT NULL,
  name_ta TEXT,
  aliases TEXT NOT NULL DEFAULT '[]', -- JSON string[]
  address TEXT,
  lat REAL,
  lng REAL,
  neighbourhood_id TEXT REFERENCES neighbourhoods(id),
  nearest_metro TEXT,
  nearest_bus TEXT,
  parking_notes TEXT,
  accessibility_notes TEXT,
  geocode_source TEXT, -- nominatim | manual
  geocode_confidence REAL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS seasons (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL,
  description_en TEXT,
  description_ta TEXT,
  starts_on TEXT NOT NULL, -- YYYY-MM-DD
  ends_on TEXT NOT NULL,
  config TEXT NOT NULL DEFAULT '{}', -- JSON: facets like art_form, sabha, session grouping
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS collections (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL,
  description_en TEXT,
  description_ta TEXT,
  filter_json TEXT NOT NULL DEFAULT '{}',
  season_id TEXT REFERENCES seasons(id),
  sort_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL, -- ics | rss | jsonld_sitemap
  url TEXT NOT NULL,
  organizer_id TEXT REFERENCES organizers(id),
  permission_recorded INTEGER NOT NULL DEFAULT 0,
  permission_note TEXT,
  etag TEXT,
  last_modified TEXT,
  last_fetch_at TEXT,
  last_status TEXT,
  last_error TEXT,
  error_count INTEGER NOT NULL DEFAULT 0,
  event_count INTEGER NOT NULL DEFAULT 0,
  poll_interval_minutes INTEGER NOT NULL DEFAULT 180,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  uid TEXT UNIQUE NOT NULL, -- stable iCalendar UID, never changes
  slug TEXT UNIQUE NOT NULL,
  title_en TEXT NOT NULL,
  title_ta TEXT,
  description_en TEXT,
  description_ta TEXT,
  category_id TEXT REFERENCES categories(id),
  subcategory_id TEXT REFERENCES categories(id),
  art_form TEXT,
  tags TEXT NOT NULL DEFAULT '[]', -- JSON string[]
  organizer_id TEXT REFERENCES organizers(id),
  venue_id TEXT REFERENCES venues(id),
  online INTEGER NOT NULL DEFAULT 0,
  stream_url TEXT,
  start_at TEXT NOT NULL, -- ISO UTC
  end_at TEXT,
  all_day INTEGER NOT NULL DEFAULT 0,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  recurrence_rule TEXT, -- RRULE string, no RRULE: prefix
  recurrence_exceptions TEXT NOT NULL DEFAULT '[]', -- JSON ISO date[] (EXDATE)
  recurrence_id TEXT, -- if this row is a single-instance override of a recurring parent, ISO instance start
  parent_event_id TEXT REFERENCES events(id),
  price_type TEXT NOT NULL DEFAULT 'free', -- free | paid | donation
  price_min REAL,
  price_max REAL,
  currency TEXT NOT NULL DEFAULT 'INR',
  ticket_url TEXT,
  languages TEXT NOT NULL DEFAULT '[]', -- JSON: Tamil|English|Hindi|Mixed
  age_suitability TEXT NOT NULL DEFAULT 'all_ages',
  accessibility TEXT NOT NULL DEFAULT '{}', -- JSON: {wheelchair, seating, hearing_support, sign_language}
  capacity INTEGER,
  status TEXT NOT NULL DEFAULT 'scheduled', -- scheduled|rescheduled|postponed|cancelled
  image_path TEXT,
  image_credit TEXT,
  image_permission TEXT, -- 'organizer_upload' | 'licensed' | null
  source_type TEXT NOT NULL DEFAULT 'organizer', -- organizer|curator|feed|email|manual|demo
  source_id TEXT REFERENCES sources(id),
  source_url TEXT,
  curator_id TEXT REFERENCES users(id),
  confidence REAL NOT NULL DEFAULT 1.0,
  verification_state TEXT NOT NULL DEFAULT 'confirmed', -- unconfirmed|needs_review|confirmed|organizer_confirmed
  moderation_status TEXT NOT NULL DEFAULT 'approved', -- pending|approved|rejected|flagged
  season_id TEXT REFERENCES seasons(id),
  weather_dependent INTEGER NOT NULL DEFAULT 0,
  sequence INTEGER NOT NULL DEFAULT 0, -- iCalendar SEQUENCE, bump on every published change
  interested_count INTEGER NOT NULL DEFAULT 0, -- anonymous aggregate only
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_events_start_at ON events(start_at);
CREATE INDEX IF NOT EXISTS idx_events_category ON events(category_id);
CREATE INDEX IF NOT EXISTS idx_events_venue ON events(venue_id);
CREATE INDEX IF NOT EXISTS idx_events_organizer ON events(organizer_id);
CREATE INDEX IF NOT EXISTS idx_events_moderation ON events(moderation_status);
CREATE INDEX IF NOT EXISTS idx_events_season ON events(season_id);

CREATE TABLE IF NOT EXISTS event_history (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id),
  changed_at TEXT NOT NULL,
  changed_by TEXT,
  action TEXT NOT NULL, -- created|updated|cancelled|approved|rejected|merged
  diff TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS idx_event_history_event ON event_history(event_id);

-- Full text search index over bilingual, transliterated text.
CREATE VIRTUAL TABLE IF NOT EXISTS events_fts USING fts5(
  event_id UNINDEXED,
  body,
  tokenize='trigram'
);

CREATE TABLE IF NOT EXISTS duplicate_candidates (
  id TEXT PRIMARY KEY,
  event_a_id TEXT NOT NULL REFERENCES events(id),
  event_b_id TEXT NOT NULL REFERENCES events(id),
  score REAL NOT NULL,
  reasons TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending', -- pending|merged|dismissed
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS otp_codes (
  id TEXT PRIMARY KEY,
  identifier TEXT NOT NULL, -- email or phone
  code_hash TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT 'login',
  expires_at TEXT NOT NULL,
  consumed INTEGER NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  token_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS saved_events (
  id TEXT PRIMARY KEY,
  anon_token TEXT NOT NULL, -- random device-scoped id, not tied to identity
  event_id TEXT NOT NULL REFERENCES events(id),
  created_at TEXT NOT NULL,
  UNIQUE(anon_token, event_id)
);

CREATE TABLE IF NOT EXISTS personal_feeds (
  id TEXT PRIMARY KEY,
  secret_token TEXT UNIQUE NOT NULL,
  label TEXT,
  filter_json TEXT NOT NULL DEFAULT '{}',
  source_mode TEXT NOT NULL DEFAULT 'filter', -- filter|saved
  anon_token TEXT,
  revoked INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  last_accessed_at TEXT
);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  details TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS email_submissions (
  id TEXT PRIMARY KEY,
  from_email TEXT NOT NULL,
  subject TEXT,
  body_text TEXT,
  poster_path TEXT,
  extracted_json TEXT,
  status TEXT NOT NULL DEFAULT 'received', -- received|extracted|confirmed|published|rejected
  confirm_token TEXT UNIQUE,
  event_id TEXT REFERENCES events(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id),
  reason TEXT NOT NULL,
  details TEXT,
  reporter_contact TEXT,
  status TEXT NOT NULL DEFAULT 'open', -- open|resolved|dismissed
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS digest_subscriptions (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  filter_json TEXT NOT NULL DEFAULT '{}',
  frequency TEXT NOT NULL DEFAULT 'weekly', -- daily | weekly
  unsubscribe_token TEXT UNIQUE NOT NULL,
  confirmed INTEGER NOT NULL DEFAULT 0,
  last_sent_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id TEXT PRIMARY KEY,
  endpoint TEXT UNIQUE NOT NULL,
  keys_json TEXT NOT NULL,
  filter_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS curator_submissions (
  id TEXT PRIMARY KEY,
  curator_id TEXT NOT NULL REFERENCES users(id),
  attribution_url TEXT NOT NULL,
  notes TEXT,
  event_id TEXT REFERENCES events(id),
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL
);
