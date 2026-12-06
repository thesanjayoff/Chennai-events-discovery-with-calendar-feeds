import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { assertUrlIsFetchable, SsrfBlockedError } from "@/lib/importers/ssrf";

describe("SSRF protection", () => {
  it("blocks loopback, private, and link-local (incl. cloud metadata) addresses", async () => {
    for (const url of ["http://127.0.0.1/", "http://10.1.2.3/", "http://169.254.169.254/latest/meta-data/", "http://[::1]/"]) {
      await expect(assertUrlIsFetchable(url)).rejects.toBeInstanceOf(SsrfBlockedError);
    }
  });

  it("blocks localhost and non-http(s) schemes", async () => {
    await expect(assertUrlIsFetchable("http://localhost/")).rejects.toBeInstanceOf(SsrfBlockedError);
    await expect(assertUrlIsFetchable("ftp://example.com/")).rejects.toBeInstanceOf(SsrfBlockedError);
    await expect(assertUrlIsFetchable("file:///etc/passwd")).rejects.toBeInstanceOf(SsrfBlockedError);
  });

  it("blocks URLs carrying embedded credentials", async () => {
    await expect(assertUrlIsFetchable("http://user:pass@example.com/")).rejects.toBeInstanceOf(SsrfBlockedError);
  });

  it("allows an ordinary public https URL", async () => {
    await expect(assertUrlIsFetchable("https://example.com/feed.ics")).resolves.toBeInstanceOf(URL);
  });
});

describe("feed importers — recorded fixtures", () => {
  const originalFetch = global.fetch;
  beforeEach(() => {
    vi.resetModules();
  });
  afterEach(() => {
    global.fetch = originalFetch;
  });

  function mockFetchOnce(body: string, headers: Record<string, string> = {}) {
    global.fetch = vi.fn(async () =>
      new Response(body, { status: 200, headers: { "content-type": "text/plain", ...headers } })
    ) as unknown as typeof fetch;
  }

  it("imports a minimal valid ICS fixture into a pending event", async () => {
    const fixture = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Test//Test//EN",
      "BEGIN:VEVENT",
      "UID:fixture-event-1@example.org",
      "DTSTAMP:20261201T000000Z",
      "DTSTART:20261224T070000Z",
      "DTEND:20261224T090000Z",
      "SUMMARY:Fixture Kutcheri",
      "LOCATION:Fixture Hall",
      "STATUS:CONFIRMED",
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ].join("\r\n");
    mockFetchOnce(fixture);

    const { db, newId, nowIso } = await import("@/lib/db");
    const { importIcsSource } = await import("@/lib/importers/ics");
    const sourceId = newId("src");
    db.prepare(
      `INSERT INTO sources (id, name, type, url, permission_recorded, event_count, created_at) VALUES (?, 'Fixture feed', 'ics', 'https://example.org/feed.ics', 1, 0, ?)`
    ).run(sourceId, nowIso());
    const source = db.prepare(`SELECT * FROM sources WHERE id = ?`).get(sourceId);

    const result = await importIcsSource(source as never);
    expect(result.imported).toBe(1);
    expect(result.errors).toHaveLength(0);

    const row = db.prepare(`SELECT * FROM events WHERE title_en = 'Fixture Kutcheri'`).get() as
      | { moderation_status: string; verification_state: string }
      | undefined;
    expect(row).toBeTruthy();
    expect(row!.moderation_status).toBe("pending");
    expect(row!.verification_state).toBe("needs_review");
  });

  it("updates an existing event and bumps sequence on re-import, and marks STATUS:CANCELLED correctly", async () => {
    const fixtureV1 = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Test//Test//EN",
      "BEGIN:VEVENT", "UID:fixture-event-2@example.org", "DTSTAMP:20261201T000000Z",
      "DTSTART:20261225T070000Z", "SUMMARY:Fixture Recital", "STATUS:CONFIRMED", "END:VEVENT",
      "END:VCALENDAR", "",
    ].join("\r\n");

    const { db, newId, nowIso } = await import("@/lib/db");
    const { importIcsSource } = await import("@/lib/importers/ics");
    const sourceId = newId("src");
    db.prepare(
      `INSERT INTO sources (id, name, type, url, permission_recorded, event_count, created_at) VALUES (?, 'Fixture feed 2', 'ics', 'https://example.org/feed2.ics', 1, 0, ?)`
    ).run(sourceId, nowIso());
    const source = db.prepare(`SELECT * FROM sources WHERE id = ?`).get(sourceId);

    mockFetchOnce(fixtureV1);
    await importIcsSource(source as never);
    const before = db.prepare(`SELECT sequence, status FROM events WHERE title_en = 'Fixture Recital'`).get() as { sequence: number; status: string };
    expect(before.sequence).toBe(0);
    expect(before.status).toBe("scheduled");

    const fixtureV2 = fixtureV1.replace("STATUS:CONFIRMED", "STATUS:CANCELLED");
    mockFetchOnce(fixtureV2);
    const sourceAfterFirstFetch = db.prepare(`SELECT * FROM sources WHERE id = ?`).get(sourceId);
    const result2 = await importIcsSource(sourceAfterFirstFetch as never);
    expect(result2.cancelled).toBe(1);

    const after = db.prepare(`SELECT sequence, status FROM events WHERE title_en = 'Fixture Recital'`).get() as { sequence: number; status: string };
    expect(after.sequence).toBe(1);
    expect(after.status).toBe("cancelled");
  });

  it("imports schema.org JSON-LD Event blocks from a fixture HTML page", async () => {
    const html = `<html><head>
      <script type="application/ld+json">
      {"@context":"https://schema.org","@type":"Event","name":"Fixture JSON-LD Show","startDate":"2026-12-26T07:00:00+05:30","location":{"@type":"Place","name":"Fixture Venue"}}
      </script>
    </head><body></body></html>`;
    mockFetchOnce(html, { "content-type": "text/html" });

    const { db, newId, nowIso } = await import("@/lib/db");
    const { importJsonLdSource } = await import("@/lib/importers/jsonld");
    const sourceId = newId("src");
    db.prepare(
      `INSERT INTO sources (id, name, type, url, permission_recorded, event_count, created_at) VALUES (?, 'Fixture JSON-LD', 'jsonld_sitemap', 'https://example.org/events', 1, 0, ?)`
    ).run(sourceId, nowIso());
    const source = db.prepare(`SELECT * FROM sources WHERE id = ?`).get(sourceId);

    const result = await importJsonLdSource(source as never);
    expect(result.imported).toBe(1);
    const row = db.prepare(`SELECT * FROM events WHERE title_en = 'Fixture JSON-LD Show'`).get();
    expect(row).toBeTruthy();
  });

  it("imports RSS items as low-confidence stubs needing manual date confirmation", async () => {
    const rss = `<?xml version="1.0"?>
      <rss version="2.0"><channel>
        <item><title>Fixture RSS Announcement</title><link>https://example.org/posts/1</link><pubDate>Mon, 01 Dec 2026 10:00:00 GMT</pubDate></item>
      </channel></rss>`;
    mockFetchOnce(rss, { "content-type": "application/rss+xml" });

    const { db, newId, nowIso } = await import("@/lib/db");
    const { importRssSource } = await import("@/lib/importers/rss");
    const sourceId = newId("src");
    db.prepare(
      `INSERT INTO sources (id, name, type, url, permission_recorded, event_count, created_at) VALUES (?, 'Fixture RSS', 'rss', 'https://example.org/feed.rss', 1, 0, ?)`
    ).run(sourceId, nowIso());
    const source = db.prepare(`SELECT * FROM sources WHERE id = ?`).get(sourceId);

    const result = await importRssSource(source as never);
    expect(result.imported).toBe(1);
    const row = db.prepare(`SELECT * FROM events WHERE title_en = 'Fixture RSS Announcement'`).get() as { confidence: number } | undefined;
    expect(row).toBeTruthy();
    expect(row!.confidence).toBeLessThan(0.5);
  });
});
