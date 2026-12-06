import { db } from "@/lib/db";
import { getVenue, getOrganizer } from "@/lib/data/queries";
import { formatIst } from "@/lib/datetime";
import type { EventRow } from "@/types/models";
import { approveEvent, rejectEvent, flagEvent, bulkApprove } from "../actions";

export default async function QueuePage() {
  const rows = db
    .prepare(`SELECT * FROM events WHERE moderation_status IN ('pending', 'flagged') ORDER BY created_at DESC`)
    .all() as EventRow[];

  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900">Review queue ({rows.length})</h1>
      <form action={bulkApprove} className="mt-4">
        <div className="space-y-4">
          {rows.map((e) => {
            const venue = getVenue(e.venue_id);
            const organizer = getOrganizer(e.organizer_id);
            return (
              <div key={e.id} className="rounded-xl border border-neutral-200 p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <input type="checkbox" name="ids" value={e.id} className="mt-1.5" />
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="font-semibold text-neutral-900">{e.title_en}</h2>
                        <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-xs text-neutral-500">
                          {e.moderation_status}
                        </span>
                        <span
                          className={
                            "rounded px-1.5 py-0.5 text-xs " +
                            (e.confidence < 0.6 ? "bg-red-100 text-red-700" : e.confidence < 0.85 ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700")
                          }
                        >
                          confidence {Math.round(e.confidence * 100)}%
                        </span>
                      </div>
                      {e.title_ta && <p className="text-sm text-neutral-500">{e.title_ta}</p>}
                      <p className="mt-1 text-sm text-neutral-600">
                        {formatIst(e.start_at)} · {venue ? venue.name_en : e.online ? "Online" : "No venue set"}
                      </p>
                      <p className="text-xs text-neutral-400">
                        Organizer: {organizer?.name_en ?? "—"} ({organizer?.verification_level ?? "unknown"}) · Source: {e.source_type}
                        {e.source_url && (
                          <>
                            {" "}·{" "}
                            <a href={e.source_url} target="_blank" rel="noopener noreferrer" className="underline">
                              original source
                            </a>
                          </>
                        )}
                      </p>
                      {e.description_en && <p className="mt-2 max-w-xl text-sm text-neutral-700">{e.description_en}</p>}
                    </div>
                  </div>
                  <div className="flex flex-shrink-0 flex-col gap-2">
                    <a href={`/events/${e.slug}`} target="_blank" rel="noopener noreferrer" className="rounded border border-neutral-300 px-3 py-1 text-center text-xs text-neutral-600">
                      Preview
                    </a>
                    <form action={approveEvent}>
                      <input type="hidden" name="id" value={e.id} />
                      <button className="w-full rounded bg-emerald-700 px-3 py-1 text-xs font-medium text-white">Approve</button>
                    </form>
                    <form action={flagEvent}>
                      <input type="hidden" name="id" value={e.id} />
                      <input type="hidden" name="reason" value="manual flag" />
                      <button className="w-full rounded bg-amber-500 px-3 py-1 text-xs font-medium text-white">Flag</button>
                    </form>
                    <form action={rejectEvent}>
                      <input type="hidden" name="id" value={e.id} />
                      <input type="hidden" name="reason" value="rejected in queue" />
                      <button className="w-full rounded bg-red-600 px-3 py-1 text-xs font-medium text-white">Reject</button>
                    </form>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {rows.length > 0 && (
          <button type="submit" className="mt-4 rounded-full bg-emerald-800 px-5 py-2 text-sm font-semibold text-white">
            Approve selected
          </button>
        )}
      </form>
      {rows.length === 0 && <p className="mt-6 text-neutral-500">Nothing waiting for review. 🎉</p>}
    </div>
  );
}
