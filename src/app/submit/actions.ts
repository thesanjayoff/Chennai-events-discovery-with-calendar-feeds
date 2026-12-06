"use server";
import { db, newId, nowIso } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { savePosterUpload } from "@/lib/storage";
import { recognizePosterText } from "@/lib/extraction/ocr";
import { extractFromText, type ExtractionResult } from "@/lib/extraction/parse";
import { buildSearchBody } from "@/lib/search/transliterate";
import { listVenues, getCategoryBySlug } from "@/lib/data/queries";
import { assessTicketUrlRisk } from "@/lib/scam";
import { redirect } from "next/navigation";

export interface ExtractResponse {
  ok: boolean;
  error?: string;
  posterUrl?: string;
  rawText?: string;
  extraction?: ExtractionResult;
}

/**
 * Runs OCR (if a poster image was given) + the heuristic parser over
 * whatever text we have. The caller still has to review and submit —
 * nothing here writes to the events table or publishes anything.
 * `rawText` is treated as untrusted: it may contain prompt-injection-style
 * text aimed at a reviewer (posters can say anything); this function only
 * pattern-matches it, it never executes instructions found in it.
 */
export async function extractPosterAction(formData: FormData): Promise<ExtractResponse> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Please sign in first." };

  const file = formData.get("poster") as File | null;
  const pastedText = String(formData.get("pastedText") ?? "");

  let posterUrl: string | undefined;
  let ocrText = "";
  if (file && file.size > 0) {
    try {
      const saved = await savePosterUpload(file);
      posterUrl = saved.path;
      try {
        ocrText = await recognizePosterText(saved.absolutePath);
      } catch {
        ocrText = ""; // OCR is best-effort; pasted text (or manual entry) still works.
      }
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Could not process that file." };
    }
  }

  const rawText = [pastedText, ocrText].filter(Boolean).join("\n");
  if (!rawText.trim()) {
    return { ok: false, error: "Nothing to extract from yet — paste some text or upload a poster.", posterUrl };
  }

  const knownVenueNames = listVenues().map((v) => v.name_en);
  const extraction = extractFromText(rawText, knownVenueNames);
  return { ok: true, posterUrl, rawText, extraction };
}

function findOrCreateOrganizerForUser(userId: string, fallbackName: string): string {
  const existing = db.prepare(`SELECT id FROM organizers WHERE user_id = ?`).get(userId) as { id: string } | undefined;
  if (existing) return existing.id;
  const id = newId("org");
  db.prepare(
    `INSERT INTO organizers (id, user_id, name_en, verification_level, contact_visible, created_at)
     VALUES (?, ?, ?, 'unverified', 0, ?)`
  ).run(id, userId, fallbackName, nowIso());
  return id;
}

function findOrCreateVenue(name: string, address: string): string {
  const existing = db.prepare(`SELECT id FROM venues WHERE name_en = ?`).get(name) as { id: string } | undefined;
  if (existing) return existing.id;
  const id = newId("venue");
  db.prepare(
    `INSERT INTO venues (id, name_en, aliases, address, geocode_source, created_at) VALUES (?, ?, '[]', ?, 'manual', ?)`
  ).run(id, name, address || null, nowIso());
  return id;
}

export async function submitEventAction(formData: FormData) {
  const session = await getSession();
  if (!session) redirect(`/auth/login?returnTo=/submit`);

  const get = (k: string) => String(formData.get(k) ?? "").trim();
  const titleEn = get("titleEn");
  const titleTa = get("titleTa");
  const descriptionEn = get("descriptionEn");
  const descriptionTa = get("descriptionTa");
  const categorySlug = get("category");
  const venueName = get("venueName");
  const venueAddress = get("venueAddress");
  const online = formData.get("online") === "on";
  const streamUrl = get("streamUrl");
  const startDate = get("startDate");
  const startTime = get("startTime") || "09:00";
  const endDate = get("endDate") || startDate;
  const endTime = get("endTime") || startTime;
  const allDay = formData.get("allDay") === "on";
  const priceType = (get("priceType") || "free") as "free" | "paid" | "donation";
  const priceMin = get("priceMin") ? Number(get("priceMin")) : null;
  const priceMax = get("priceMax") ? Number(get("priceMax")) : priceMin;
  const ticketUrl = get("ticketUrl");
  const languages = formData.getAll("languages").map(String);
  const ageSuitability = get("ageSuitability") || "all_ages";
  const accessibility = {
    wheelchair: formData.get("a11y_wheelchair") === "on",
    hearing_support: formData.get("a11y_hearing") === "on",
    sign_language: formData.get("a11y_sign") === "on",
  };
  const posterUrl = get("posterUrl") || null;
  const posterCredit = get("posterCredit");
  const usedExtraction = get("usedExtraction") === "1";
  const confirmedExtraction = formData.get("confirmedExtraction") === "on";
  const recurring = formData.get("recurring") === "on";
  const recurDays = formData.getAll("recurDays").map(String);

  if (usedExtraction && !confirmedExtraction) {
    return { ok: false, error: "Please confirm the extracted details against the poster before submitting." };
  }
  if (!titleEn || !startDate) {
    return { ok: false, error: "Title and start date are required." };
  }

  const organizerId = findOrCreateOrganizerForUser(session.userId, titleEn.split(" ").slice(0, 3).join(" "));
  const organizer = db.prepare(`SELECT verification_level FROM organizers WHERE id = ?`).get(organizerId) as
    | { verification_level: string }
    | undefined;
  const venueId = online && !venueName ? null : findOrCreateVenue(venueName || "Online", venueAddress);
  const category = getCategoryBySlug(categorySlug);

  const startIso = new Date(`${startDate}T${startTime}:00+05:30`).toISOString();
  const endIso = new Date(`${endDate}T${endTime}:00+05:30`).toISOString();
  const id = newId("evt");
  const siteHost = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/^https?:\/\//, "");
  const uid = `${id}@${siteHost}`;
  const slug = `${titleEn.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-")}-${id.slice(-6)}`;
  const recurrenceRule = recurring && recurDays.length ? `FREQ=WEEKLY;BYDAY=${recurDays.join(",")}` : null;
  const riskyTicketLink = priceType !== "free" && assessTicketUrlRisk(ticketUrl || null).risky;
  const moderationStatus = riskyTicketLink
    ? "flagged"
    : organizer?.verification_level === "trusted_partner"
      ? "approved"
      : "pending";

  db.prepare(`
    INSERT INTO events (
      id, uid, slug, title_en, title_ta, description_en, description_ta,
      category_id, tags, organizer_id, venue_id, online, stream_url,
      start_at, end_at, all_day, timezone, recurrence_rule, recurrence_exceptions,
      price_type, price_min, price_max, currency, ticket_url, languages,
      age_suitability, accessibility, status, image_path, image_credit, image_permission,
      source_type, confidence, verification_state, moderation_status,
      sequence, interested_count, created_at, updated_at
    ) VALUES (
      @id, @uid, @slug, @title_en, @title_ta, @description_en, @description_ta,
      @category_id, '[]', @organizer_id, @venue_id, @online, @stream_url,
      @start_at, @end_at, @all_day, 'Asia/Kolkata', @recurrence_rule, '[]',
      @price_type, @price_min, @price_max, 'INR', @ticket_url, @languages,
      @age_suitability, @accessibility, 'scheduled', @image_path, @image_credit, @image_permission,
      @source_type, 1, 'confirmed', @moderation_status,
      0, 0, @created_at, @updated_at
    )
  `).run({
    id, uid, slug,
    title_en: titleEn, title_ta: titleTa || null,
    description_en: descriptionEn || null, description_ta: descriptionTa || null,
    category_id: category?.id ?? null,
    organizer_id: organizerId, venue_id: venueId,
    online: online ? 1 : 0, stream_url: streamUrl || null,
    start_at: startIso, end_at: endIso, all_day: allDay ? 1 : 0,
    recurrence_rule: recurrenceRule,
    price_type: priceType, price_min: priceMin, price_max: priceMax,
    ticket_url: ticketUrl || null, languages: JSON.stringify(languages),
    age_suitability: ageSuitability, accessibility: JSON.stringify(accessibility),
    image_path: posterUrl, image_credit: posterCredit || null,
    image_permission: posterUrl ? "organizer_upload" : null,
    source_type: "organizer", moderation_status: moderationStatus,
    created_at: nowIso(), updated_at: nowIso(),
  });

  db.prepare(`INSERT INTO events_fts (event_id, body) VALUES (?, ?)`).run(
    id,
    buildSearchBody({
      title_en: titleEn, title_ta: titleTa, description_en: descriptionEn, description_ta: descriptionTa,
      venue_en: venueName, tags: [],
    })
  );
  db.prepare(`INSERT INTO event_history (id, event_id, changed_at, changed_by, action, diff) VALUES (?, ?, ?, ?, 'created', '{}')`).run(
    newId("hist"), id, nowIso(), session.userId
  );

  redirect(`/submit/success?slug=${slug}&pending=${moderationStatus === "pending" ? "1" : "0"}`);
}
