"use server";
import { db, newId, nowIso } from "@/lib/db";
import { requireRole } from "@/lib/auth/guard";
import { scanForDuplicates } from "@/lib/dedup";
import { revalidatePath } from "next/cache";

async function audit(action: string, targetType: string, targetId: string, details: object = {}) {
  const session = await requireRole(["moderator", "admin"]);
  db.prepare(`INSERT INTO audit_log (id, actor, action, target_type, target_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
    newId("audit"), session.identifier, action, targetType, targetId, JSON.stringify(details), nowIso()
  );
  return session;
}

export async function approveEvent(formData: FormData) {
  const id = String(formData.get("id"));
  await audit("approve", "event", id);
  db.prepare(`UPDATE events SET moderation_status = 'approved', verification_state = 'confirmed', updated_at = ? WHERE id = ?`).run(nowIso(), id);
  db.prepare(`INSERT INTO event_history (id, event_id, changed_at, changed_by, action, diff) VALUES (?, ?, ?, 'moderator', 'approved', '{}')`).run(newId("hist"), id, nowIso());
  revalidatePath("/admin/queue");
}

export async function rejectEvent(formData: FormData) {
  const id = String(formData.get("id"));
  const reason = String(formData.get("reason") ?? "");
  await audit("reject", "event", id, { reason });
  db.prepare(`UPDATE events SET moderation_status = 'rejected', updated_at = ? WHERE id = ?`).run(nowIso(), id);
  db.prepare(`INSERT INTO event_history (id, event_id, changed_at, changed_by, action, diff) VALUES (?, ?, ?, 'moderator', 'rejected', ?)`).run(newId("hist"), id, nowIso(), JSON.stringify({ reason }));
  revalidatePath("/admin/queue");
}

export async function flagEvent(formData: FormData) {
  const id = String(formData.get("id"));
  const reason = String(formData.get("reason") ?? "");
  await audit("flag", "event", id, { reason });
  db.prepare(`UPDATE events SET moderation_status = 'flagged', updated_at = ? WHERE id = ?`).run(nowIso(), id);
  revalidatePath("/admin/queue");
}

export async function bulkApprove(formData: FormData) {
  const ids = formData.getAll("ids").map(String);
  for (const id of ids) {
    await audit("approve", "event", id, { bulk: true });
    db.prepare(`UPDATE events SET moderation_status = 'approved', verification_state = 'confirmed', updated_at = ? WHERE id = ?`).run(nowIso(), id);
  }
  revalidatePath("/admin/queue");
}

export async function dismissDuplicate(formData: FormData) {
  const id = String(formData.get("id"));
  await audit("dismiss_duplicate", "duplicate_candidate", id);
  db.prepare(`UPDATE duplicate_candidates SET status = 'dismissed' WHERE id = ?`).run(id);
  revalidatePath("/admin/duplicates");
}

/**
 * Merges two candidate-duplicate events into one. Organizer-confirmed data
 * always wins: if exactly one side has verification_state='organizer_confirmed'
 * and the other doesn't, that side is kept regardless of which id the
 * moderator marked "keep" for metadata purposes — the other event is
 * rejected and its id is recorded so old links/feeds degrade gracefully.
 */
export async function mergeDuplicates(formData: FormData) {
  const candidateId = String(formData.get("candidateId"));
  const keepId = String(formData.get("keepId"));
  const dropId = String(formData.get("dropId"));

  const keep = db.prepare(`SELECT * FROM events WHERE id = ?`).get(keepId) as { verification_state: string } | undefined;
  const drop = db.prepare(`SELECT * FROM events WHERE id = ?`).get(dropId) as { verification_state: string } | undefined;
  let finalKeepId = keepId, finalDropId = dropId;
  if (drop?.verification_state === "organizer_confirmed" && keep?.verification_state !== "organizer_confirmed") {
    finalKeepId = dropId;
    finalDropId = keepId;
  }

  await audit("merge_duplicate", "duplicate_candidate", candidateId, { kept: finalKeepId, dropped: finalDropId });
  db.prepare(`UPDATE events SET moderation_status = 'rejected', updated_at = ? WHERE id = ?`).run(nowIso(), finalDropId);
  db.prepare(`UPDATE events SET moderation_status = 'approved', updated_at = ? WHERE id = ? AND moderation_status != 'rejected'`).run(nowIso(), finalKeepId);
  db.prepare(`UPDATE duplicate_candidates SET status = 'merged' WHERE id = ?`).run(candidateId);
  db.prepare(`INSERT INTO event_history (id, event_id, changed_at, changed_by, action, diff) VALUES (?, ?, ?, 'moderator', 'merged', ?)`).run(
    newId("hist"), finalDropId, nowIso(), JSON.stringify({ mergedInto: finalKeepId })
  );
  revalidatePath("/admin/duplicates");
}

export async function runDuplicateScan() {
  await requireRole(["moderator", "admin"]);
  scanForDuplicates();
  revalidatePath("/admin/duplicates");
}

export async function resolveReport(formData: FormData) {
  const id = String(formData.get("id"));
  const status = String(formData.get("status"));
  await audit("resolve_report", "report", id, { status });
  db.prepare(`UPDATE reports SET status = ? WHERE id = ?`).run(status, id);
  revalidatePath("/admin/reports");
}
