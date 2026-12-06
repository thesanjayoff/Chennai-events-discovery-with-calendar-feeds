import { db } from "@/lib/db";
import type { Source } from "@/types/models";
import { fetchSourceNow, addSource } from "./actions";

export default async function SourcesPage() {
  const sources = db.prepare(`SELECT * FROM sources ORDER BY created_at DESC`).all() as Source[];

  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900">Feed sources</h1>
      <p className="mt-2 text-sm text-neutral-500">
        Only sources with a recorded permission note are imported. Imports always land in the review queue — never
        published automatically.
      </p>

      <div className="mt-6 space-y-3">
        {sources.map((s) => (
          <div key={s.id} className="rounded-xl border border-neutral-200 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-neutral-900">{s.name} <span className="text-xs text-neutral-400">({s.type})</span></p>
                <p className="break-all text-xs text-neutral-500">{s.url}</p>
              </div>
              <form action={fetchSourceNow}>
                <input type="hidden" name="id" value={s.id} />
                <button className="rounded-full bg-emerald-800 px-4 py-1.5 text-sm font-medium text-white">Fetch now</button>
              </form>
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-neutral-500">
              <span>Last fetch: {s.last_fetch_at ? new Date(s.last_fetch_at).toLocaleString() : "never"}</span>
              <span>Status: {s.last_status ?? "—"}</span>
              <span>Events seen: {s.event_count}</span>
              <span>Errors: {s.error_count}</span>
            </div>
            {s.last_error && <p className="mt-1 text-xs text-red-600">{s.last_error}</p>}
            <p className="mt-2 rounded bg-neutral-50 p-2 text-xs text-neutral-600">Permission: {s.permission_note}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 rounded-xl border border-dashed border-neutral-300 p-4">
        <h2 className="text-sm font-semibold text-neutral-900">Add a permitted source</h2>
        <form action={addSource} className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input name="name" placeholder="Source name" required className="rounded border border-neutral-300 px-2 py-1.5 text-sm" />
          <select name="type" className="rounded border border-neutral-300 px-2 py-1.5 text-sm">
            <option value="ics">ICS</option>
            <option value="rss">RSS</option>
            <option value="jsonld_sitemap">schema.org JSON-LD page</option>
          </select>
          <input name="url" type="url" placeholder="https://example.org/events.ics" required className="col-span-2 rounded border border-neutral-300 px-2 py-1.5 text-sm" />
          <textarea
            name="permissionNote"
            required
            placeholder="How/when did the site owner agree we can import this? (required)"
            className="col-span-2 rounded border border-neutral-300 px-2 py-1.5 text-sm"
            rows={2}
          />
          <button type="submit" className="col-span-2 self-start rounded-full bg-emerald-800 px-5 py-2 text-sm font-semibold text-white">
            Add source
          </button>
        </form>
      </div>
    </div>
  );
}
