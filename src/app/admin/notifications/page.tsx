import { db } from "@/lib/db";
import NotificationTriggers from "./NotificationTriggers";

export default function AdminNotificationsPage() {
  const digestCount = (db.prepare(`SELECT COUNT(*) AS c FROM digest_subscriptions WHERE confirmed = 1`).get() as { c: number }).c;
  const pushCount = (db.prepare(`SELECT COUNT(*) AS c FROM push_subscriptions`).get() as { c: number }).c;

  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900">Notifications</h1>
      <p className="mt-1 text-sm text-neutral-500">
        {digestCount} confirmed digest subscription(s) · {pushCount} push subscription(s). No real cron or email
        provider is wired up in this environment — use these buttons to trigger what a scheduled job would do in
        production.
      </p>
      <NotificationTriggers />
    </div>
  );
}
