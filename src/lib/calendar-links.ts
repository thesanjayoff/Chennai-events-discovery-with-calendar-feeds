import type { EventRow } from "@/types/models";
import { eventPageUrl } from "./ical/feed";

function toGoogleDate(iso: string, allDay: boolean): string {
  const d = new Date(iso);
  if (allDay) return d.toISOString().slice(0, 10).replace(/-/g, "");
  return d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}

export function googleCalendarUrl(event: EventRow, venueLabel?: string | null): string {
  const start = toGoogleDate(event.start_at, !!event.all_day);
  const end = toGoogleDate(event.end_at ?? event.start_at, !!event.all_day);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title_en,
    dates: `${start}/${end}`,
    details: `${event.description_en ?? ""}\n\n${eventPageUrl(event.slug)}`,
    location: venueLabel ?? "",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function outlookCalendarUrl(event: EventRow, venueLabel?: string | null): string {
  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: event.title_en,
    startdt: new Date(event.start_at).toISOString(),
    enddt: new Date(event.end_at ?? event.start_at).toISOString(),
    body: `${event.description_en ?? ""}\n\n${eventPageUrl(event.slug)}`,
    location: venueLabel ?? "",
    allday: event.all_day ? "true" : "false",
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
}

export function singleEventIcsUrl(slug: string): string {
  return `/feeds/event/${slug}.ics`;
}
