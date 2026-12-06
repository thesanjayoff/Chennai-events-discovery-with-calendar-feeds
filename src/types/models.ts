export type VerificationLevel =
  | "unverified"
  | "email_verified"
  | "verified_org"
  | "trusted_partner";

export type EventStatus = "scheduled" | "rescheduled" | "postponed" | "cancelled";
export type ModerationStatus = "pending" | "approved" | "rejected" | "flagged";
export type VerificationState = "unconfirmed" | "needs_review" | "confirmed" | "organizer_confirmed";
export type PriceType = "free" | "paid" | "donation";
export type SourceType = "organizer" | "curator" | "feed" | "email" | "manual" | "demo";
export type Language = "Tamil" | "English" | "Hindi" | "Mixed";
export type AgeSuitability = "all_ages" | "kids" | "13_plus" | "18_plus";

export interface Accessibility {
  wheelchair?: boolean;
  seating?: boolean;
  hearing_support?: boolean;
  sign_language?: boolean;
  notes?: string;
}

export interface Neighbourhood {
  id: string;
  slug: string;
  name_en: string;
  name_ta: string;
}

export interface Category {
  id: string;
  slug: string;
  name_en: string;
  name_ta: string;
  parent_id: string | null;
}

export interface Organizer {
  id: string;
  user_id: string | null;
  name_en: string;
  name_ta: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  domain: string | null;
  social_url: string | null;
  bio_en: string | null;
  bio_ta: string | null;
  verification_level: VerificationLevel;
  contact_visible: 0 | 1;
  flagged_reason: string | null;
  created_at: string;
}

export interface Venue {
  id: string;
  name_en: string;
  name_ta: string | null;
  aliases: string; // JSON string[]
  address: string | null;
  lat: number | null;
  lng: number | null;
  neighbourhood_id: string | null;
  nearest_metro: string | null;
  nearest_bus: string | null;
  parking_notes: string | null;
  accessibility_notes: string | null;
  geocode_source: string | null;
  geocode_confidence: number | null;
  created_at: string;
}

export interface EventRow {
  id: string;
  uid: string;
  slug: string;
  title_en: string;
  title_ta: string | null;
  description_en: string | null;
  description_ta: string | null;
  category_id: string | null;
  subcategory_id: string | null;
  art_form: string | null;
  tags: string; // JSON string[]
  organizer_id: string | null;
  venue_id: string | null;
  online: 0 | 1;
  stream_url: string | null;
  start_at: string;
  end_at: string | null;
  all_day: 0 | 1;
  timezone: string;
  recurrence_rule: string | null;
  recurrence_exceptions: string; // JSON string[]
  recurrence_id: string | null;
  parent_event_id: string | null;
  price_type: PriceType;
  price_min: number | null;
  price_max: number | null;
  currency: string;
  ticket_url: string | null;
  languages: string; // JSON Language[]
  age_suitability: AgeSuitability;
  accessibility: string; // JSON Accessibility
  capacity: number | null;
  status: EventStatus;
  image_path: string | null;
  image_credit: string | null;
  image_permission: string | null;
  source_type: SourceType;
  source_id: string | null;
  source_url: string | null;
  curator_id: string | null;
  confidence: number;
  verification_state: VerificationState;
  moderation_status: ModerationStatus;
  season_id: string | null;
  weather_dependent: 0 | 1;
  sequence: number;
  interested_count: number;
  created_at: string;
  updated_at: string;
}

export interface EventWithRelations extends EventRow {
  organizer?: Organizer | null;
  venue?: Venue | null;
  category?: Category | null;
  subcategory?: Category | null;
  neighbourhood?: Neighbourhood | null;
}

export interface Source {
  id: string;
  name: string;
  type: "ics" | "rss" | "jsonld_sitemap";
  url: string;
  organizer_id: string | null;
  permission_recorded: 0 | 1;
  permission_note: string | null;
  etag: string | null;
  last_modified: string | null;
  last_fetch_at: string | null;
  last_status: string | null;
  last_error: string | null;
  error_count: number;
  event_count: number;
  poll_interval_minutes: number;
  created_at: string;
}

export interface Season {
  id: string;
  slug: string;
  name_en: string;
  name_ta: string;
  description_en: string | null;
  description_ta: string | null;
  starts_on: string;
  ends_on: string;
  config: string; // JSON
  active: 0 | 1;
}

export interface Collection {
  id: string;
  slug: string;
  name_en: string;
  name_ta: string;
  description_en: string | null;
  description_ta: string | null;
  filter_json: string;
  season_id: string | null;
  sort_order: number;
  active: 0 | 1;
}

export interface DigestSubscription {
  id: string;
  email: string;
  filter_json: string;
  frequency: "daily" | "weekly";
  unsubscribe_token: string;
  confirmed: 0 | 1;
  last_sent_at: string | null;
  created_at: string;
}

export interface PushSubscriptionRow {
  id: string;
  endpoint: string;
  keys_json: string;
  filter_json: string;
  created_at: string;
}

export function parseJsonArray<T = string>(value: string | null | undefined): T[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function parseJsonObject<T extends object>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return { ...fallback, ...JSON.parse(value) };
  } catch {
    return fallback;
  }
}
