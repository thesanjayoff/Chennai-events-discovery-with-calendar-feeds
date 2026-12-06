"use server";
import { db, newId, nowIso } from "@/lib/db";
import { requireRole } from "@/lib/auth/guard";
import { revalidatePath } from "next/cache";

export async function setOrganizerVerification(formData: FormData) {
  const session = await requireRole(["moderator", "admin"]);
  const id = String(formData.get("id"));
  const level = String(formData.get("level"));
  db.prepare(`UPDATE organizers SET verification_level = ? WHERE id = ?`).run(level, id);
  db.prepare(`INSERT INTO audit_log (id, actor, action, target_type, target_id, details, created_at) VALUES (?, ?, 'set_verification', 'organizer', ?, ?, ?)`).run(
    newId("audit"), session.identifier, id, JSON.stringify({ level }), nowIso()
  );
  revalidatePath("/admin/organizers");
}
