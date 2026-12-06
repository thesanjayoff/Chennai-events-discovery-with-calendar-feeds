import type { EventRow, Organizer, Venue } from "@/types/models";
import { eventPageUrl } from "./ical/feed";
import { APP_CONFIG } from "@/config/app";

// Maps to schema.org/Event per https://schema.org/docs/events.html and
// Google's structured data guidelines (status + attendance mode + offers).
export function eventJsonLd(event: EventRow, venue?: Venue, organizer?: Organizer) {
  const eventStatus = {
    scheduled: "https://schema.org/EventScheduled",
    rescheduled: "https://schema.org/EventRescheduled",
    postponed: "https://schema.org/EventPostponed",
    cancelled: "https://schema.org/EventCancelled",
  }[event.status];

  const attendanceMode = event.online
    ? venue
      ? "https://schema.org/MixedEventAttendanceMode"
      : "https://schema.org/OnlineEventAttendanceMode"
    : "https://schema.org/OfflineEventAttendanceMode";

  const location = event.online
    ? venue
      ? [venueToPlace(venue), { "@type": "VirtualLocation", url: event.stream_url ?? eventPageUrl(event.slug) }]
      : { "@type": "VirtualLocation", url: event.stream_url ?? eventPageUrl(event.slug) }
    : venue
      ? venueToPlace(venue)
      : undefined;

  const offers =
    event.price_type === "free"
      ? { "@type": "Offer", price: "0", priceCurrency: event.currency, availability: "https://schema.org/InStock", url: event.ticket_url ?? eventPageUrl(event.slug) }
      : {
          "@type": "Offer",
          price: event.price_min ?? undefined,
          priceCurrency: event.currency,
          availability: "https://schema.org/InStock",
          url: event.ticket_url ?? eventPageUrl(event.slug),
        };

  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.title_en,
    description: event.description_en ?? undefined,
    startDate: event.start_at,
    endDate: event.end_at ?? undefined,
    eventStatus,
    eventAttendanceMode: attendanceMode,
    location,
    image: event.image_path ? `${APP_CONFIG.siteUrl}${event.image_path}` : undefined,
    offers,
    organizer: organizer
      ? { "@type": "Organization", name: organizer.name_en, url: organizer.website ?? undefined }
      : undefined,
    url: eventPageUrl(event.slug),
    inLanguage: JSON.parse(event.languages || "[]").includes("Tamil") ? "ta" : "en",
  };
}

function venueToPlace(venue: Venue) {
  return {
    "@type": "Place",
    name: venue.name_en,
    address: venue.address ?? undefined,
    geo: venue.lat && venue.lng ? { "@type": "GeoCoordinates", latitude: venue.lat, longitude: venue.lng } : undefined,
  };
}
