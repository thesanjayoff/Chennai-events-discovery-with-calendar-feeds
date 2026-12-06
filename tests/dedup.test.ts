import { describe, it, expect } from "vitest";
import { scoreDuplicate } from "@/lib/dedup";
import { makeEvent } from "./fixtures";

describe("fuzzy duplicate scoring", () => {
  it("scores a near-identical title at the same time and venue as a likely duplicate", () => {
    const a = makeEvent({ title_en: "Sikkil Gurucharan — Carnatic Vocal Kutcheri", start_at: "2026-12-24T07:00:00.000Z", venue_id: "venue_1" });
    const b = makeEvent({ title_en: "Sri Sikkil Gurucharan Kutcheri @ Music Academy", start_at: "2026-12-24T07:15:00.000Z", venue_id: "venue_1" });
    const { score, reasons } = scoreDuplicate(a, b);
    expect(score).toBeGreaterThan(0.6);
    expect(reasons.length).toBeGreaterThan(0);
  });

  it("does not over-score two unrelated events that merely share a category and venue", () => {
    const a = makeEvent({ title_en: "Community beach clean-up", start_at: "2026-12-24T07:00:00.000Z", venue_id: "venue_2" });
    const b = makeEvent({ title_en: "Startup pitch night", start_at: "2026-12-24T07:30:00.000Z", venue_id: "venue_2" });
    const { score } = scoreDuplicate(a, b);
    expect(score).toBeLessThan(0.6);
  });

  it("scores two clearly different events on different days and venues as not duplicates", () => {
    const a = makeEvent({ title_en: "Classical dance recital", start_at: "2026-12-01T12:00:00.000Z", venue_id: "venue_1" });
    const b = makeEvent({ title_en: "Tech meetup: intro to Rust", start_at: "2026-12-20T15:00:00.000Z", venue_id: "venue_3" });
    const { score } = scoreDuplicate(a, b);
    expect(score).toBeLessThan(0.3);
  });

  it("gives some weight to venue proximity even without a shared venue_id", () => {
    const close = scoreDuplicate(
      { ...makeEvent({ title_en: "Open mic night", start_at: "2026-12-24T14:00:00.000Z" }), venue_lat: 13.05, venue_lng: 80.24 },
      { ...makeEvent({ title_en: "Open mic evening", start_at: "2026-12-24T14:10:00.000Z" }), venue_lat: 13.0501, venue_lng: 80.2401 }
    );
    expect(close.score).toBeGreaterThan(0.5);
  });
});
