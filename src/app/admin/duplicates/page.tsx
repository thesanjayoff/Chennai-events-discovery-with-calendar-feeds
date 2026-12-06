import { db } from "@/lib/db";
import { formatIst } from "@/lib/datetime";
import { getVenue } from "@/lib/data/queries";
import { dismissDuplicate, mergeDuplicates, runDuplicateScan } from "../actions";
import type { EventRow } from "@/types/models";

interface CandidateRow {
  id: string;
  score: number;
  reasons: string;
  event_a_id: string;
  event_b_id: string;
}

export default async function DuplicatesPage() {
  const candidates = db
    .prepare(`SELECT * FROM duplicate_candidates WHERE status = 'pending' ORDER BY score DESC`)
    .all() as CandidateRow[];

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-neutral-900">Possible duplicates ({candidates.length})</h1>
        <form action={runDuplicateScan}>
          <button className="rounded-full border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700">
            Re-scan now
          </button>
        </form>
      </div>

      <div className="mt-6 space-y-4">
        {candidates.map((c) => {
          const a = db.prepare(`SELECT * FROM events WHERE id = ?`).get(c.event_a_id) as EventRow | undefined;
          const b = db.prepare(`SELECT * FROM events WHERE id = ?`).get(c.event_b_id) as EventRow | undefined;
          if (!a || !b) return null;
          const reasons = JSON.parse(c.reasons || "[]") as string[];
          return (
            <div key={c.id} className="rounded-xl border border-neutral-200 p-4">
              <p className="text-xs text-neutral-500">
                Score {(c.score * 100).toFixed(0)}% · {reasons.join(", ")}
              </p>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {[a, b].map((e) => {
                  const venue = getVenue(e.venue_id);
                  return (
                    <div key={e.id} className="rounded-lg bg-neutral-50 p-3 text-sm">
                      <p className="font-medium text-neutral-900">{e.title_en}</p>
                      <p className="text-neutral-500">{formatIst(e.start_at)}</p>
                      <p className="text-neutral-500">{venue?.name_en ?? "—"}</p>
                      <p className="text-xs text-neutral-400">
                        {e.source_type} · {e.verification_state}
                      </p>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 flex gap-2">
                <form action={mergeDuplicates}>
                  <input type="hidden" name="candidateId" value={c.id} />
                  <input type="hidden" name="keepId" value={a.id} />
                  <input type="hidden" name="dropId" value={b.id} />
                  <button className="rounded bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white">
                    Keep &ldquo;{a.title_en.slice(0, 24)}…&rdquo;
                  </button>
                </form>
                <form action={mergeDuplicates}>
                  <input type="hidden" name="candidateId" value={c.id} />
                  <input type="hidden" name="keepId" value={b.id} />
                  <input type="hidden" name="dropId" value={a.id} />
                  <button className="rounded bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white">
                    Keep &ldquo;{b.title_en.slice(0, 24)}…&rdquo;
                  </button>
                </form>
                <form action={dismissDuplicate}>
                  <input type="hidden" name="id" value={c.id} />
                  <button className="rounded border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-600">
                    Not a duplicate
                  </button>
                </form>
              </div>
            </div>
          );
        })}
      </div>
      {candidates.length === 0 && <p className="mt-6 text-neutral-500">No pending duplicate candidates.</p>}
    </div>
  );
}
