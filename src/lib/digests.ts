import { db } from "./db";
import { searchEvents, type SearchFilters } from "./search";
import { formatIst } from "./datetime";
import { eventPageUrl } from "./ical/feed";
import { APP_NAME, APP_CONFIG } from "@/config/app";
import type { DigestSubscription } from "@/types/models";

export interface DigestContent {
  subject: string;
  text: string;
}

export function buildDigestContent(sub: DigestSubscription): DigestContent | null {
  const filter: SearchFilters = JSON.parse(sub.filter_json || "{}");
  const windowDays = sub.frequency === "daily" ? 1 : 7;
  const from = new Date().toISOString();
  const to = new Date(Date.now() + windowDays * 24 * 3600_000).toISOString();
  const { events } = searchEvents({ ...filter, dateFrom: from, dateTo: to, limit: 20 });
  if (events.length === 0) return null;

  const lines = events.map((e) => `• ${e.title_en} — ${formatIst(e.start_at)}\n  ${eventPageUrl(e.slug)}`);
  const text = [
    `Your ${sub.frequency} ${APP_NAME} digest — ${events.length} upcoming event${events.length === 1 ? "" : "s"}:`,
    "",
    ...lines,
    "",
    `Unsubscribe: ${APP_CONFIG.siteUrl}/notifications/unsubscribe/${sub.unsubscribe_token}`,
  ].join("\n");

  return { subject: `${APP_NAME}: ${events.length} upcoming event${events.length === 1 ? "" : "s"} for you`, text };
}

/**
 * No real email provider is wired up in this environment (see README) —
 * "sending" means logging the rendered digest to the server console, the
 * same honest stand-in used for OTP codes and email-in confirmation links.
 * In production this function's console.log would become a call to an
 * actual transactional-email API.
 */
export function sendDueDigests(): { sent: number; skipped: number } {
  const subs = db.prepare(`SELECT * FROM digest_subscriptions WHERE confirmed = 1`).all() as DigestSubscription[];
  let sent = 0;
  let skipped = 0;
  const now = Date.now();

  for (const sub of subs) {
    const intervalMs = (sub.frequency === "daily" ? 1 : 7) * 24 * 3600_000;
    const due = !sub.last_sent_at || now - new Date(sub.last_sent_at).getTime() >= intervalMs;
    if (!due) {
      skipped++;
      continue;
    }
    const content = buildDigestContent(sub);
    if (content) {
      console.log(`[nigazhvu] digest for ${sub.email} (${sub.frequency}):\n${content.text}\n`);
      sent++;
    }
    db.prepare(`UPDATE digest_subscriptions SET last_sent_at = ? WHERE id = ?`).run(new Date().toISOString(), sub.id);
  }
  return { sent, skipped };
}
