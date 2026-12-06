"use server";
import { db, newId, nowIso } from "@/lib/db";
import { extractFromText, type ExtractionResult } from "@/lib/extraction/parse";
import { listVenues } from "@/lib/data/queries";
import { buildSearchBody } from "@/lib/search/transliterate";
import { savePosterUpload } from "@/lib/storage";
import crypto from "node:crypto";
import { redirect } from "next/navigation";

export interface ReceiveEmailResponse {
  ok: boolean;
  error?: string;
  confirmToken?: string;
}

/**
 * Stands in for an inbound-email webhook (e.g. SendGrid Inbound Parse /
 * Mailgun routes) — in production this would be called by that provider,
 * not filled in by hand. No real mailbox is wired up in this environment,
 * so this page lets you simulate what arrives: sender, subject, body text,
 * and an optional poster attachment. The confirmation link that would
 * normally be emailed back to the sender is shown directly here instead.
 */
export async function receiveEmailAction(formData: FormData): Promise<ReceiveEmailResponse> {
  const fromEmail = String(formData.get("fromEmail") ?? "").trim().toLowerCase();
  const subject = String(formData.get("subject") ?? "").trim();
  const bodyText = String(formData.get("bodyText") ?? "").trim();
  const file = formData.get("poster") as File | null;

  if (!fromEmail || !fromEmail.includes("@")) return { ok: false, error: "A valid sender address is required." };
  if (!bodyText && (!file || file.size === 0)) return { ok: false, error: "The email needs a body or a poster attachment." };

  let posterPath: string | null = null;
  if (file && file.size > 0) {
    try {
      const saved = await savePosterUpload(file);
      posterPath = saved.path;
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Could not process the attachment." };
    }
  }

  const knownVenueNames = listVenues().map((v) => v.name_en);
  const rawText = [subject, bodyText].filter(Boolean).join("\n");
  const extraction = extractFromText(rawText, knownVenueNames);

  const confirmToken = crypto.randomBytes(20).toString("base64url");
  db.prepare(
    `INSERT INTO email_submissions (id, from_email, subject, body_text, poster_path, extracted_json, status, confirm_token, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'extracted', ?, ?)`
  ).run(newId("emsub"), fromEmail, subject || null, bodyText || null, posterPath, JSON.stringify(extraction), confirmToken, nowIso());

  console.log(`[nigazhvu] email-in confirmation link for ${fromEmail}: /email-in/confirm/${confirmToken}`);
  return { ok: true, confirmToken };
}

export async function confirmEmailSubmissionAction(formData: FormData): Promise<void> {
  const token = String(formData.get("token"));
  const submission = db.prepare(`SELECT * FROM email_submissions WHERE confirm_token = ?`).get(token) as
    | { id: string; from_email: string; poster_path: string | null }
    | undefined;
  if (!submission) return;

  const get = (k: string) => String(formData.get(k) ?? "").trim();
  const titleEn = get("titleEn");
  const startDate = get("startDate");
  const startTime = get("startTime") || "09:00";
  const venueName = get("venueName");
  const priceType = (get("priceType") || "free") as "free" | "paid" | "donation";
  const confirmed = formData.get("confirmed") === "on";

  if (!confirmed || !titleEn || !startDate) return;

  const venueId = venueName
    ? ((db.prepare(`SELECT id FROM venues WHERE name_en = ?`).get(venueName) as { id: string } | undefined)?.id ??
      (() => {
        const id = newId("venue");
        db.prepare(`INSERT INTO venues (id, name_en, aliases, geocode_source, created_at) VALUES (?, ?, '[]', 'manual', ?)`).run(id, venueName, nowIso());
        return id;
      })())
    : null;

  // Email-in has the weakest identity signal of any channel (anyone can put
  // any "From" address in an email) — every submission lands at
  // organizer-domain-grouped-but-unverified, and always goes to moderation
  // regardless of the organizer's past history.
  const domain = submission.from_email.split("@")[1] ?? submission.from_email;
  let organizer = db.prepare(`SELECT id FROM organizers WHERE domain = ?`).get(domain) as { id: string } | undefined;
  if (!organizer) {
    const id = newId("org");
    db.prepare(
      `INSERT INTO organizers (id, name_en, email, domain, verification_level, contact_visible, created_at) VALUES (?, ?, ?, ?, 'unverified', 0, ?)`
    ).run(id, domain, submission.from_email, domain, nowIso());
    organizer = { id };
  }

  const id = newId("evt");
  const siteHost = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/^https?:\/\//, "");
  const uid = `${id}@${siteHost}`;
  const slug = `${titleEn.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-")}-${id.slice(-6)}`;
  const startIso = new Date(`${startDate}T${startTime}:00+05:30`).toISOString();

  db.prepare(`
    INSERT INTO events (
      id, uid, slug, title_en, tags, organizer_id, venue_id, online, start_at, all_day, timezone,
      price_type, languages, age_suitability, accessibility, status, image_path, image_permission,
      source_type, source_url, confidence, verification_state, moderation_status,
      sequence, interested_count, created_at, updated_at
    ) VALUES (
      ?, ?, ?, ?, '[]', ?, ?, 0, ?, 0, 'Asia/Kolkata',
      ?, '[]', 'all_ages', '{}', 'scheduled', ?, ?,
      'email', ?, 0.5, 'needs_review', 'pending',
      0, 0, ?, ?
    )
  `).run(id, uid, slug, titleEn, organizer.id, venueId, startIso, priceType, submission.poster_path, submission.poster_path ? "organizer_upload" : null, `mailto:${submission.from_email}`, nowIso(), nowIso());

  db.prepare(`INSERT INTO events_fts (event_id, body) VALUES (?, ?)`).run(id, buildSearchBody({ title_en: titleEn, venue_en: venueName }));
  db.prepare(`UPDATE email_submissions SET status = 'confirmed', event_id = ? WHERE id = ?`).run(id, submission.id);

  redirect(`/submit/success?slug=${slug}&pending=1`);
}
