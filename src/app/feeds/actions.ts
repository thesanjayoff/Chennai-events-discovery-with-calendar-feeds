"use server";
import { db, newId, nowIso } from "@/lib/db";
import { getAnonToken } from "@/lib/anon";
import { redirect } from "next/navigation";
import crypto from "node:crypto";

function newSecretToken(): string {
  return crypto.randomBytes(24).toString("base64url"); // high-entropy, URL-safe
}

export async function createFilterFeed(formData: FormData) {
  const filterJson = String(formData.get("filterJson") ?? "{}");
  const label = String(formData.get("label") ?? "");
  const token = newSecretToken();
  db.prepare(
    `INSERT INTO personal_feeds (id, secret_token, label, filter_json, source_mode, anon_token, created_at)
     VALUES (?, ?, ?, ?, 'filter', NULL, ?)`
  ).run(newId("pfeed"), token, label || null, filterJson, nowIso());
  redirect(`/feeds/view/${token}`);
}

export async function createSavedEventsFeed() {
  const anon = await getAnonToken();
  const token = newSecretToken();
  db.prepare(
    `INSERT INTO personal_feeds (id, secret_token, label, filter_json, source_mode, anon_token, created_at)
     VALUES (?, ?, 'My saved events', '{}', 'saved', ?, ?)`
  ).run(newId("pfeed"), token, anon, nowIso());
  redirect(`/feeds/view/${token}`);
}

export async function regenerateFeed(oldToken: string) {
  const row = db.prepare(`SELECT * FROM personal_feeds WHERE secret_token = ?`).get(oldToken) as
    | { id: string; label: string | null; filter_json: string; source_mode: string; anon_token: string | null }
    | undefined;
  if (!row) return;
  const newToken = newSecretToken();
  db.prepare(`UPDATE personal_feeds SET revoked = 1 WHERE id = ?`).run(row.id);
  db.prepare(
    `INSERT INTO personal_feeds (id, secret_token, label, filter_json, source_mode, anon_token, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(newId("pfeed"), newToken, row.label, row.filter_json, row.source_mode, row.anon_token, nowIso());
  redirect(`/feeds/view/${newToken}`);
}

export async function revokeFeed(token: string) {
  db.prepare(`UPDATE personal_feeds SET revoked = 1 WHERE secret_token = ?`).run(token);
  redirect(`/feeds`);
}
