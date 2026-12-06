import Link from "next/link";
import { db } from "@/lib/db";
import { countModerationQueue } from "@/lib/data/queries";

export default async function AdminDashboard() {
  const counts = countModerationQueue();
  const sources = (db.prepare(`SELECT COUNT(*) AS c FROM sources`).get() as { c: number }).c;
  const openReports = (db.prepare(`SELECT COUNT(*) AS c FROM reports WHERE status = 'open'`).get() as { c: number }).c;
  const totalEvents = (db.prepare(`SELECT COUNT(*) AS c FROM events WHERE moderation_status = 'approved'`).get() as { c: number }).c;

  const tiles = [
    { label: "Pending review", value: counts.pending, href: "/admin/queue" },
    { label: "Flagged", value: counts.flagged, href: "/admin/queue" },
    { label: "Duplicate candidates", value: counts.duplicates, href: "/admin/duplicates" },
    { label: "Open reports", value: openReports, href: "/admin/reports" },
    { label: "Feed sources", value: sources, href: "/admin/sources" },
    { label: "Live events", value: totalEvents, href: "/search" },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900">Moderation dashboard</h1>
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="rounded-xl border border-neutral-200 p-4 hover:border-emerald-600">
            <p className="text-3xl font-bold text-neutral-900">{t.value}</p>
            <p className="text-sm text-neutral-500">{t.label}</p>
          </Link>
        ))}
      </div>

      <div className="mt-10 rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-sm text-neutral-600">
        <h2 className="font-semibold text-neutral-800">Content guidelines (summary)</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>No hate speech, illegal content, scams, or misleading claims.</li>
          <li>A wrong date or venue is the worst failure — when in doubt, reject and ask the organizer to resubmit rather than guess.</li>
          <li>Paid events from unverified organizers get a fraud warning automatically; escalate ones that look coordinated (new account, several paid events, reused images) to a flag.</li>
          <li>Political, religious, and age-restricted events are allowed but should be factual and non-inflammatory — check the full guidelines at <Link href="/about#guidelines" className="underline">/about#guidelines</Link>.</li>
        </ul>
      </div>
    </div>
  );
}
