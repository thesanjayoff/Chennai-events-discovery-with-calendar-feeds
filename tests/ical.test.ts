import { describe, it, expect } from "vitest";
import ICAL from "ical.js";
import { buildCalendar, addEventToCalendar, parseRecurrence } from "@/lib/ical/feed";
import { makeEvent } from "./fixtures";

function linesOf(ics: string): string[] {
  return ics.split("\r\n").filter(Boolean);
}

describe("iCalendar feed generation", () => {
  it("produces output that ical.js can parse without errors", () => {
    const cal = buildCalendar({ name: "Test feed" });
    addEventToCalendar(cal, makeEvent({ title_en: "Kutcheri Night" }));
    const ics = cal.toString();
    expect(() => new ICAL.Component(ICAL.parse(ics))).not.toThrow();
  });

  it("round-trips Tamil text correctly", () => {
    const cal = buildCalendar({ name: "Test feed" });
    addEventToCalendar(cal, makeEvent({ title_en: "கச்சேரி இரவு", description_en: "மார்கழி பருவ நிகழ்ச்சி" }));
    const ics = cal.toString();
    const comp = new ICAL.Component(ICAL.parse(ics));
    const vevent = comp.getFirstSubcomponent("vevent")!;
    const event = new ICAL.Event(vevent);
    expect(event.summary).toBe("கச்சேரி இரவு");
    expect(event.description).toBe("மார்கழி பருவ நிகழ்ச்சி");
  });

  it("folds long lines to at most 75 octets per RFC 5545, continuation lines starting with a space", () => {
    const cal = buildCalendar({ name: "Test feed" });
    addEventToCalendar(
      cal,
      makeEvent({
        title_en: "A very long event title that should definitely require line folding because it exceeds the seventy-five octet limit several times over",
      })
    );
    const ics = cal.toString();
    for (const line of linesOf(ics)) {
      // Each physical line (continuation lines already start with a space,
      // counted as part of the 75-octet budget) must fit the RFC limit.
      expect(Buffer.byteLength(line, "utf-8")).toBeLessThanOrEqual(75);
    }
    // At least one SUMMARY continuation line (folded, starting with a space) must exist.
    expect(ics).toMatch(/\r\n /);
  });

  it("emits UTC Z timestamps, not floating local time (Asia/Kolkata has no DST so this is unambiguous)", () => {
    const cal = buildCalendar({ name: "Test feed" });
    addEventToCalendar(cal, makeEvent({ start_at: "2026-12-24T07:00:00.000Z" }));
    const ics = cal.toString();
    expect(ics).toMatch(/DTSTART:\d{8}T\d{6}Z/);
  });

  it("marks cancelled events with STATUS:CANCELLED and a CANCELLED: prefix on the summary", () => {
    const cal = buildCalendar({ name: "Test feed" });
    addEventToCalendar(cal, makeEvent({ title_en: "Open-air concert", status: "cancelled" }));
    const ics = cal.toString();
    expect(ics).toMatch(/STATUS:CANCELLED/);
    expect(ics).toMatch(/SUMMARY:CANCELLED: Open-air concert/);
  });

  it("keeps the UID stable across re-generation and bumps SEQUENCE on update", () => {
    const base = makeEvent({ uid: "evt_fixed@nigazhvu.test", sequence: 0 });
    const cal1 = buildCalendar({ name: "Test feed" });
    addEventToCalendar(cal1, base);
    const ics1 = cal1.toString();

    const updated = { ...base, sequence: 1, title_en: "Updated title" };
    const cal2 = buildCalendar({ name: "Test feed" });
    addEventToCalendar(cal2, updated);
    const ics2 = cal2.toString();

    const uid1 = /UID:(.+)/.exec(ics1)![1].trim();
    const uid2 = /UID:(.+)/.exec(ics2)![1].trim();
    expect(uid1).toBe(uid2);
    expect(ics1).toMatch(/SEQUENCE:0/);
    expect(ics2).toMatch(/SEQUENCE:1/);
  });

  it("parses a weekly RRULE and merges EXDATEs from recurrence_exceptions", () => {
    const options = parseRecurrence("FREQ=WEEKLY;BYDAY=SA,SU", [new Date("2026-12-26T00:00:00Z")]);
    expect(options).toBeDefined();
    expect(options!.byDay).toEqual(["SA", "SU"]);
    expect(options!.exclude).toHaveLength(1);
  });

  it("round-trips a recurring event's RRULE through ical.js", () => {
    const cal = buildCalendar({ name: "Test feed" });
    addEventToCalendar(cal, makeEvent({ recurrence_rule: "FREQ=WEEKLY;BYDAY=SA,SU;COUNT=8" }));
    const ics = cal.toString();
    const comp = new ICAL.Component(ICAL.parse(ics));
    const vevent = comp.getFirstSubcomponent("vevent")!;
    expect(vevent.getFirstPropertyValue("rrule")).toBeTruthy();
  });

  it("includes the event page URL and schema-correct DTSTAMP/LAST-MODIFIED", () => {
    const cal = buildCalendar({ name: "Test feed" });
    addEventToCalendar(cal, makeEvent({ slug: "my-event" }));
    const ics = cal.toString();
    expect(ics).toMatch(/\/events\/my-event/);
    expect(ics).toMatch(/DTSTAMP:\d{8}T\d{6}Z/);
    expect(ics).toMatch(/LAST-MODIFIED:\d{8}T\d{6}Z/);
  });
});
