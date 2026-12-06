"use server";
import { db, newId, nowIso } from "@/lib/db";
import { requireRole } from "@/lib/auth/guard";
import { importIcsSource } from "@/lib/importers/ics";
import { importRssSource } from "@/lib/importers/rss";
import { importJsonLdSource } from "@/lib/importers/jsonld";
import type { Source } from "@/types/models";
import { revalidatePath } from "next/cache";

export async function fetchSourceNow(formData: FormData) {
  await requireRole(["moderator", "admin"]);
  const id = String(formData.get("id"));
  const source = db.prepare(`SELECT * FROM sources WHERE id = ?`).get(id) as Source | undefined;
  if (!source) return;
  try {
    if (source.type === "ics") await importIcsSource(source);
    else if (source.type === "rss") await importRssSource(source);
    else await importJsonLdSource(source);
  } catch (e) {
    db.prepare(`UPDATE sources SET last_error = ?, error_count = error_count + 1 WHERE id = ?`).run(
      e instanceof Error ? e.message : "Unknown error",
      id
    );
  }
  revalidatePath("/admin/sources");
}

export async function addSource(formData: FormData) {
  await requireRole(["moderator", "admin"]);
  const name = String(formData.get("name") ?? "").trim();
  const type = String(formData.get("type") ?? "ics") as Source["type"];
  const url = String(formData.get("url") ?? "").trim();
  const permissionNote = String(formData.get("permissionNote") ?? "").trim();
  if (!name || !url || !permissionNote) return; // permission note is mandatory — see the source policy

  db.prepare(
    `INSERT INTO sources (id, name, type, url, permission_recorded, permission_note, event_count, created_at) VALUES (?, ?, ?, ?, 1, ?, 0, ?)`
  ).run(newId("src"), name, type, url, permissionNote, nowIso());
  revalidatePath("/admin/sources");
}
