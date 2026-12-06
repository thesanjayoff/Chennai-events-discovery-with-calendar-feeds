import { describe, it, expect } from "vitest";
import { eventJsonLd } from "@/lib/jsonld";
import { makeEvent } from "./fixtures";
import type { Venue, Organizer } from "@/types/models";

const venue: Venue = {
  id: "venue_1", name_en: "Music Academy", name_ta: null, aliases: "[]", address: "T. Nagar, Chennai",
  lat: 13.034, lng: 80.235, neighbourhood_id: null, nearest_metro: null, nearest_bus: null,
  parking_notes: null, accessibility_notes: null, geocode_source: "manual", geocode_confidence: null,
  created_at: new Date().toISOString(),
};

const organizer: Organizer = {
  id: "org_1", user_id: null, name_en: "Example Sabha", name_ta: null, email: null, phone: null,
  website: "https://example-sabha.in", domain: null, social_url: null, bio_en: null, bio_ta: null,
  verification_level: "verified_org", contact_visible: 0, flagged_reason: null, created_at: new Date().toISOString(),
};

describe("schema.org Event JSON-LD", () => {
  it("includes required Event fields", () => {
    const jsonld = eventJsonLd(makeEvent({ title_en: "Kutcheri Night" }), venue, organizer);
    expect(jsonld["@type"]).toBe("Event");
    expect(jsonld.name).toBe("Kutcheri Night");
    expect(jsonld.startDate).toBeTruthy();
    expect(jsonld.location).toMatchObject({ "@type": "Place", name: "Music Academy" });
    expect(jsonld.organizer).toMatchObject({ name: "Example Sabha" });
  });

  it("maps event status to the correct schema.org enum value", () => {
    expect(eventJsonLd(makeEvent({ status: "cancelled" })).eventStatus).toBe("https://schema.org/EventCancelled");
    expect(eventJsonLd(makeEvent({ status: "postponed" })).eventStatus).toBe("https://schema.org/EventPostponed");
    expect(eventJsonLd(makeEvent({ status: "scheduled" })).eventStatus).toBe("https://schema.org/EventScheduled");
  });

  it("uses VirtualLocation for online events and MixedEventAttendanceMode when both online and venued", () => {
    const onlineOnly = eventJsonLd(makeEvent({ online: 1, stream_url: "https://example.org/stream" }));
    expect(onlineOnly.eventAttendanceMode).toBe("https://schema.org/OnlineEventAttendanceMode");
    expect(onlineOnly.location).toMatchObject({ "@type": "VirtualLocation" });

    const hybrid = eventJsonLd(makeEvent({ online: 1, stream_url: "https://example.org/stream" }), venue);
    expect(hybrid.eventAttendanceMode).toBe("https://schema.org/MixedEventAttendanceMode");
    expect(Array.isArray(hybrid.location)).toBe(true);
  });

  it("prices free events at 0 and paid events at their minimum price", () => {
    const free = eventJsonLd(makeEvent({ price_type: "free" }));
    expect(free.offers).toMatchObject({ price: "0" });
    const paid = eventJsonLd(makeEvent({ price_type: "paid", price_min: 500, price_max: 1500 }));
    expect(paid.offers).toMatchObject({ price: 500 });
  });

  it("sets inLanguage to ta when Tamil is among the event's languages", () => {
    const tamil = eventJsonLd(makeEvent({ languages: JSON.stringify(["Tamil", "English"]) }));
    expect(tamil.inLanguage).toBe("ta");
    const english = eventJsonLd(makeEvent({ languages: JSON.stringify(["English"]) }));
    expect(english.inLanguage).toBe("en");
  });
});
