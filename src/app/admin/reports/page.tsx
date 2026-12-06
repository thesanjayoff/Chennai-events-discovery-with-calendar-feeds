import { db } from "@/lib/db";
import { resolveReport } from "../actions";

interface ReportRow {
  id: string;
  event_id: string;
  reason: string;
  details: string | null;
  status: string;
  created_at: string;
}

export default async function ReportsPage() {
  const reports = db
    .prepare(
      `SELECT r.*, e.title_en, e.slug FROM reports r JOIN events e ON e.id = r.event_id WHERE r.status = 'open' ORDER BY r.created_at DESC`
    )
    .all() as (ReportRow & { title_en: string; slug: string })[];

  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900">Reports ({reports.length})</h1>
      <div className="mt-6 space-y-3">
        {reports.map((r) => (
          <div key={r.id} className="rounded-xl border border-neutral-200 p-4">
            <p className="font-medium text-neutral-900">{r.title_en}</p>
            <p className="text-sm text-neutral-600">Reason: {r.reason}</p>
            {r.details && <p className="text-sm text-neutral-500">{r.details}</p>}
            <div className="mt-2 flex gap-2">
              <a href={`/events/${r.slug}`} target="_blank" rel="noopener noreferrer" className="rounded border border-neutral-300 px-3 py-1 text-xs text-neutral-600">
                View event
              </a>
              <form action={resolveReport}>
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="status" value="resolved" />
                <button className="rounded bg-emerald-700 px-3 py-1 text-xs font-medium text-white">Mark resolved</button>
              </form>
              <form action={resolveReport}>
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="status" value="dismissed" />
                <button className="rounded border border-neutral-300 px-3 py-1 text-xs text-neutral-600">Dismiss</button>
              </form>
            </div>
          </div>
        ))}
      </div>
      {reports.length === 0 && <p className="mt-6 text-neutral-500">No open reports.</p>}
    </div>
  );
}
