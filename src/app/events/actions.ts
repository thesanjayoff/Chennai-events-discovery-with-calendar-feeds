"use server";
import { db, newId, nowIso } from "@/lib/db";
import { getOrCreateAnonToken } from "@/lib/anon";
import { revalidatePath } from "next/cache";

export async function toggleSaveEvent(eventId: string, slug: string): Promise<{ saved: boolean }> {
  const anon = await getOrCreateAnonToken();
  const existing = db
    .prepare(`SELECT id FROM saved_events WHERE anon_token = ? AND event_id = ?`)
    .get(anon, eventId) as { id: string } | undefined;

  if (existing) {
    db.prepare(`DELETE FROM saved_events WHERE id = ?`).run(existing.id);
    db.prepare(`UPDATE events SET interested_count = MAX(0, interested_count - 1) WHERE id = ?`).run(eventId);
    revalidatePath(`/events/${slug}`);
    return { saved: false };
  }

  db.prepare(`INSERT INTO saved_events (id, anon_token, event_id, created_at) VALUES (?, ?, ?, ?)`).run(
    newId("saved"),
    anon,
    eventId,
    nowIso()
  );
  db.prepare(`UPDATE events SET interested_count = interested_count + 1 WHERE id = ?`).run(eventId);
  revalidatePath(`/events/${slug}`);
  return { saved: true };
}

export async function submitReport(eventId: string, reason: string, details: string, contact: string) {
  db.prepare(
    `INSERT INTO reports (id, event_id, reason, details, reporter_contact, created_at) VALUES (?, ?, ?, ?, ?, ?)`
  ).run(newId("report"), eventId, reason, details || null, contact || null, nowIso());
  return { ok: true };
}
