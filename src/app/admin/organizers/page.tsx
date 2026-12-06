import { db } from "@/lib/db";
import type { Organizer } from "@/types/models";
import { setOrganizerVerification } from "./actions";

export default async function OrganizersPage() {
  const organizers = db
    .prepare(
      `SELECT o.*, (SELECT COUNT(*) FROM events e WHERE e.organizer_id = o.id AND e.price_type = 'paid') AS paid_event_count
       FROM organizers o ORDER BY o.created_at DESC`
    )
    .all() as (Organizer & { paid_event_count: number })[];

  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900">Organizers</h1>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-neutral-500">
            <tr>
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Verification</th>
              <th className="py-2 pr-4">Paid events</th>
              <th className="py-2 pr-4">Flag</th>
              <th className="py-2 pr-4">Action</th>
            </tr>
          </thead>
          <tbody>
            {organizers.map((o) => (
              <tr key={o.id} className="border-t border-neutral-100">
                <td className="py-2 pr-4">{o.name_en}</td>
                <td className="py-2 pr-4">
                  <span
                    className={
                      "rounded px-1.5 py-0.5 text-xs " +
                      (o.verification_level === "unverified"
                        ? "bg-neutral-100 text-neutral-600"
                        : o.verification_level === "trusted_partner"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-sky-100 text-sky-700")
                    }
                  >
                    {o.verification_level}
                  </span>
                </td>
                <td className="py-2 pr-4">
                  {o.paid_event_count}
                  {o.verification_level === "unverified" && o.paid_event_count >= 3 && (
                    <span className="ml-1 text-xs text-red-600">⚠ several paid events, unverified</span>
                  )}
                </td>
                <td className="py-2 pr-4 text-xs text-neutral-500">{o.flagged_reason ?? "—"}</td>
                <td className="py-2 pr-4">
                  <form action={setOrganizerVerification} className="flex gap-1">
                    <input type="hidden" name="id" value={o.id} />
                    <select name="level" defaultValue={o.verification_level} className="rounded border border-neutral-300 px-1 py-0.5 text-xs">
                      <option value="unverified">unverified</option>
                      <option value="email_verified">email_verified</option>
                      <option value="verified_org">verified_org</option>
                      <option value="trusted_partner">trusted_partner</option>
                    </select>
                    <button className="rounded bg-emerald-700 px-2 py-0.5 text-xs text-white">Set</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
