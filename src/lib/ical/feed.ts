import ical, {
  ICalCalendar,
  ICalCalendarMethod,
  ICalEventStatus,
  ICalAlarmType,
  ICalEventRepeatingFreq,
  ICalWeekday,
  type ICalRepeatingOptions,
} from "ical-generator";
import type { EventRow } from "@/types/models";
import { parseJsonArray } from "@/types/models";
import { APP_CONFIG, APP_NAME } from "@/config/app";

export interface FeedMeta {
  name: string;
  description?: string;
  /** Minutes before start to fire a VALARM reminder. Omit for no alarm. */
  reminderMinutes?: number;
  /** Suggested client refresh interval, ISO 8601 duration (e.g. "PT3H"). */
  refreshInterval?: string;
  /** Absolute URL of this feed itself (for the SOURCE/URL property). */
  feedUrl?: string;
}

export interface FeedEventExtras {
  venueName?: string | null;
  venueAddress?: string | null;
  lat?: number | null;
  lng?: number | null;
  categoryName?: string | null;
}

function mapStatus(status: EventRow["status"]): ICalEventStatus {
  switch (status) {
    case "cancelled":
      return ICalEventStatus.CANCELLED;
    case "postponed":
    case "rescheduled":
      return ICalEventStatus.TENTATIVE;
    default:
      return ICalEventStatus.CONFIRMED;
  }
}

export function eventPageUrl(slug: string): string {
  return `${APP_CONFIG.siteUrl}/events/${slug}`;
}

const WEEKDAY_CODES = new Set(["MO", "TU", "WE", "TH", "FR", "SA", "SU"]);

/**
 * Parses our stored RRULE value string ("FREQ=WEEKLY;BYDAY=SU;UNTIL=...")
 * into ical-generator's structured repeating options, merging in EXDATEs.
 * We only ever write simple FREQ/BYDAY/INTERVAL/COUNT/UNTIL/BYMONTH(DAY)
 * combinations (see src/lib/recurrence.ts), so a small key=value parser is
 * enough — no need for the full `rrule` grammar here.
 */
export function parseRecurrence(rrule: string, exceptions: Date[]): ICalRepeatingOptions | undefined {
  const parts = Object.fromEntries(
    rrule.split(";").map((p) => {
      const [k, v] = p.split("=");
      return [k.toUpperCase(), v];
    })
  );
  const freq = (parts.FREQ as string | undefined)?.toUpperCase();
  if (!freq || !(freq in ICalEventRepeatingFreq)) return undefined;

  const options: ICalRepeatingOptions = { freq: ICalEventRepeatingFreq[freq as keyof typeof ICalEventRepeatingFreq] };
  if (parts.BYDAY) {
    options.byDay = parts.BYDAY.split(",").filter((d) => WEEKDAY_CODES.has(d)) as ICalWeekday[];
  }
  if (parts.INTERVAL) options.interval = Number(parts.INTERVAL);
  if (parts.COUNT) options.count = Number(parts.COUNT);
  if (parts.UNTIL) {
    // Accepts both basic (YYYYMMDD[THHMMSSZ]) and ISO forms.
    const raw = parts.UNTIL;
    const iso = /^\d{8}T?\d{0,6}Z?$/.test(raw)
      ? `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}${raw.length > 8 ? "T" + raw.slice(9, 15) : ""}`
      : raw;
    options.until = new Date(iso);
  }
  if (parts.BYMONTH) options.byMonth = parts.BYMONTH.split(",").map(Number);
  if (parts.BYMONTHDAY) options.byMonthDay = parts.BYMONTHDAY.split(",").map(Number);
  if (exceptions.length) options.exclude = exceptions;
  return options;
}

/** Appends one event (honouring cancellation, recurrence, and single-instance overrides) to an open calendar. */
export function addEventToCalendar(
  calendar: ICalCalendar,
  event: EventRow,
  extras: FeedEventExtras = {},
  reminderMinutes?: number
) {
  const start = new Date(event.start_at);
  const end = event.end_at ? new Date(event.end_at) : undefined;
  const exceptions = parseJsonArray<string>(event.recurrence_exceptions).map((d) => new Date(d));
  const location = extras.venueName
    ? `${extras.venueName}${extras.venueAddress ? ", " + extras.venueAddress : ""}`
    : undefined;

  const ical_event = calendar.createEvent({
    id: event.uid,
    sequence: event.sequence,
    start,
    end,
    allDay: !!event.all_day,
    stamp: new Date(), // DTSTAMP: when *this* representation of the feed was generated
    lastModified: new Date(event.updated_at),
    summary: event.status === "cancelled" ? `CANCELLED: ${event.title_en}` : event.title_en,
    description: {
      plain: event.description_en ?? "",
      html: event.description_en ? `<p>${escapeHtml(event.description_en)}</p>` : undefined,
    },
    location: location
      ? { title: location, geo: extras.lat && extras.lng ? { lat: extras.lat, lon: extras.lng } : undefined }
      : undefined,
    url: eventPageUrl(event.slug),
    status: mapStatus(event.status),
    repeating: event.recurrence_rule ? parseRecurrence(event.recurrence_rule, exceptions) : undefined,
    ...(event.recurrence_id ? { recurrenceId: new Date(event.recurrence_id) } : {}),
  });

  if (extras.categoryName) {
    ical_event.createCategory({ name: extras.categoryName });
  }

  if (reminderMinutes && event.status !== "cancelled") {
    ical_event.createAlarm({
      type: ICalAlarmType.display,
      trigger: reminderMinutes * 60,
      description: `${event.title_en} starts in ${reminderMinutes} minutes`,
    });
  }

  return ical_event;
}

export function buildCalendar(meta: FeedMeta): ICalCalendar {
  // Deliberately no calendar-level `timezone`: every DTSTART/DTEND below is a
  // genuine UTC instant (our `start_at`/`end_at` columns are stored in UTC),
  // so ical-generator emits RFC 5545 "Z" times. That's one of the two
  // RFC-sanctioned ways to represent a fixed local time unambiguously —
  // Asia/Kolkata has no DST, so UTC-with-Z round-trips to the correct Chennai
  // wall-clock time in every calendar client without needing a VTIMEZONE
  // block. Floating (no Z, no TZID) times would be wrong here: a viewer in
  // another timezone would see the event at their own local 9am, not
  // Chennai's — see the "feed quirks" note in the README.
  const calendar = ical({
    name: meta.name,
    prodId: { company: APP_NAME, product: "nigazhvu-feeds", language: "EN" },
    method: ICalCalendarMethod.PUBLISH,
  });
  (calendar as unknown as { x: (k: string, v: string) => void }).x("X-WR-TIMEZONE", APP_CONFIG.timezone);
  if (meta.description) calendar.description(meta.description);
  calendar.source(meta.feedUrl ?? APP_CONFIG.siteUrl);
  calendar.ttl(meta.refreshInterval ? isoDurationToSeconds(meta.refreshInterval) : 3 * 3600);
  // REFRESH-INTERVAL / X-PUBLISHED-TTL hint for clients that honour it (Apple/Outlook; see README for how each client actually behaves).
  (calendar as unknown as { x: (k: string, v: string) => void }).x(
    "X-PUBLISHED-TTL",
    meta.refreshInterval ?? "PT3H"
  );
  return calendar;
}

function isoDurationToSeconds(iso: string): number {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?$/.exec(iso);
  if (!m) return 3 * 3600;
  const hours = Number(m[1] ?? 0);
  const minutes = Number(m[2] ?? 0);
  return hours * 3600 + minutes * 60;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}
