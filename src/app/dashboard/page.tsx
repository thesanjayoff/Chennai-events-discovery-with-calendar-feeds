import Link from "next/link";
import { getSession } from "@/lib/auth/index";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getDictionary, getLocale } from "@/lib/i18n";
import { formatIst } from "@/lib/datetime";
import type { EventRow, Organizer } from "@/types/models";

export default async function OrganizerDashboard() {
  const session = await getSession();
  if (!session) redirect("/auth/login?returnTo=/dashboard");

  const locale = await getLocale();
  const t = getDictionary(locale);

  const organizer = db.prepare(`SELECT * FROM organizers WHERE user_id = ?`).get(session.userId) as Organizer | undefined;
  if (!organizer) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-neutral-900">No organizer profile yet</h1>
        <p className="mt-2 text-neutral-600">Submit your first event and we'll set one up for you.</p>
        <Link href="/submit" className="mt-4 inline-block rounded-full bg-emerald-800 px-5 py-2.5 font-semibold text-white">
          {t("nav.submit")}
        </Link>
      </div>
    );
  }

  const events = db.prepare(`SELECT * FROM events WHERE organizer_id = ? ORDER BY start_at DESC`).all(organizer.id) as EventRow[];
  const totals = {
    live: events.filter((e) => e.moderation_status === "approved").length,
    pending: events.filter((e) => e.moderation_status === "pending").length,
    interested: events.reduce((sum, e) => sum + e.interested_count, 0),
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-neutral-900">{organizer.name_en}</h1>
        <Link href="/submit" className="rounded-full bg-emerald-800 px-4 py-2 text-sm font-semibold text-white">
          + New event
        </Link>
      </div>
      <p className="mt-1 text-sm text-neutral-500">
        Verification: <span className="font-medium">{organizer.verification_level}</span>
      </p>

      <div className="mt-6 grid grid-cols-3 gap-4 text-center">
        <div className="rounded-xl border border-neutral-200 p-4">
          <p className="text-2xl font-bold text-neutral-900">{totals.live}</p>
          <p className="text-xs text-neutral-500">Live events</p>
        </div>
        <div className="rounded-xl border border-neutral-200 p-4">
          <p className="text-2xl font-bold text-neutral-900">{totals.pending}</p>
          <p className="text-xs text-neutral-500">Pending review</p>
        </div>
        <div className="rounded-xl border border-neutral-200 p-4">
          <p className="text-2xl font-bold text-neutral-900">{totals.interested}</p>
          <p className="text-xs text-neutral-500">Total "interested" (anonymous, aggregate)</p>
        </div>
      </div>

      <h2 className="mt-8 text-lg font-semibold text-neutral-900">Your events</h2>
      <div className="mt-3 space-y-2">
        {events.map((e) => (
          <div key={e.id} className="flex items-center justify-between rounded-lg border border-neutral-200 p-3 text-sm">
            <div>
              <Link href={`/events/${e.slug}`} className="font-medium text-neutral-900 hover:underline">{e.title_en}</Link>
              <p className="text-neutral-500">{formatIst(e.start_at)}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-neutral-500">{e.interested_count} interested</span>
              <span
                className={
                  "rounded px-2 py-0.5 text-xs " +
                  (e.moderation_status === "approved"
                    ? "bg-emerald-100 text-emerald-700"
                    : e.moderation_status === "rejected"
                      ? "bg-red-100 text-red-700"
                      : "bg-amber-100 text-amber-700")
                }
              >
                {e.moderation_status}
              </span>
            </div>
          </div>
        ))}
        {events.length === 0 && <p className="text-neutral-500">No events yet.</p>}
      </div>
    </div>
  );
}
