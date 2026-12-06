import * as webpush from "web-push";
import fs from "node:fs";
import path from "node:path";
import { db } from "./db";
import { APP_CONFIG } from "@/config/app";
import type { PushSubscriptionRow } from "@/types/models";

const VAPID_PATH = path.join(process.cwd(), "data", "vapid.json");

/**
 * VAPID keys identify this server to push services (no account/API key
 * needed). If not given via env vars, a keypair is generated once and
 * cached on disk under data/ (gitignored) so it stays stable across
 * restarts — regenerating it would silently invalidate every existing
 * subscriber.
 */
function getVapidKeys(): { publicKey: string; privateKey: string } {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  }
  if (fs.existsSync(VAPID_PATH)) {
    return JSON.parse(fs.readFileSync(VAPID_PATH, "utf-8"));
  }
  const keys = webpush.generateVAPIDKeys();
  fs.mkdirSync(path.dirname(VAPID_PATH), { recursive: true });
  fs.writeFileSync(VAPID_PATH, JSON.stringify(keys, null, 2));
  return keys;
}

export function getPublicVapidKey(): string {
  return getVapidKeys().publicKey;
}

webpush.setVapidDetails(`mailto:${APP_CONFIG.supportEmail}`, getVapidKeys().publicKey, getVapidKeys().privateKey);

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
}

/**
 * Sends to every stored subscription, dropping any that the push service
 * reports as gone (410/404) rather than retrying them forever.
 */
export async function sendPushToAll(payload: PushPayload): Promise<{ sent: number; removed: number }> {
  const subs = db.prepare(`SELECT * FROM push_subscriptions`).all() as PushSubscriptionRow[];
  let sent = 0;
  let removed = 0;
  for (const sub of subs) {
    try {
      const keys = JSON.parse(sub.keys_json);
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys },
        JSON.stringify(payload)
      );
      sent++;
    } catch (e: unknown) {
      const statusCode = (e as { statusCode?: number } | undefined)?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        db.prepare(`DELETE FROM push_subscriptions WHERE id = ?`).run(sub.id);
        removed++;
      }
    }
  }
  return { sent, removed };
}
