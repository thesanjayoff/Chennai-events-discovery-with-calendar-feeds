"use server";
import { db, newId, nowIso } from "@/lib/db";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";

export async function subscribeToDigest(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const frequency = String(formData.get("frequency") ?? "weekly") as "daily" | "weekly";
  const category = String(formData.get("category") ?? "");
  const neighbourhood = String(formData.get("neighbourhood") ?? "");
  if (!email || !email.includes("@")) return;

  const filter = { ...(category ? { category } : {}), ...(neighbourhood ? { neighbourhood } : {}) };
  const unsubscribeToken = crypto.randomBytes(20).toString("base64url");

  // No real email provider here — confirmation is immediate for the demo
  // (see README); in production this would land as "pending" until the
  // subscriber clicks a confirmation link, same as /email-in.
  db.prepare(
    `INSERT INTO digest_subscriptions (id, email, filter_json, frequency, unsubscribe_token, confirmed, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)`
  ).run(newId("dig"), email, JSON.stringify(filter), frequency, unsubscribeToken, nowIso());

  revalidatePath("/notifications");
}

export async function unsubscribeFromDigest(token: string) {
  db.prepare(`DELETE FROM digest_subscriptions WHERE unsubscribe_token = ?`).run(token);
}

export async function savePushSubscription(subscriptionJson: string, filterJson: string) {
  const sub = JSON.parse(subscriptionJson) as { endpoint: string; keys: Record<string, string> };
  const existing = db.prepare(`SELECT id FROM push_subscriptions WHERE endpoint = ?`).get(sub.endpoint) as { id: string } | undefined;
  if (existing) return;
  db.prepare(
    `INSERT INTO push_subscriptions (id, endpoint, keys_json, filter_json, created_at) VALUES (?, ?, ?, ?, ?)`
  ).run(newId("push"), sub.endpoint, JSON.stringify(sub.keys), filterJson || "{}", nowIso());
}

export async function removePushSubscription(endpoint: string) {
  db.prepare(`DELETE FROM push_subscriptions WHERE endpoint = ?`).run(endpoint);
}
