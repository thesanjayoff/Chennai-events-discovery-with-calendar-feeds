import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import type { ExtractionResult } from "@/lib/extraction/parse";
import { confirmEmailSubmissionAction } from "../../actions";

interface SubmissionRow {
  id: string;
  from_email: string;
  subject: string | null;
  body_text: string | null;
  extracted_json: string;
  status: string;
}

export default async function ConfirmEmailPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const submission = db.prepare(`SELECT * FROM email_submissions WHERE confirm_token = ?`).get(token) as SubmissionRow | undefined;
  if (!submission) notFound();

  if (submission.status === "confirmed") {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <p className="text-neutral-600">This submission has already been confirmed and published.</p>
      </div>
    );
  }

  const extraction: ExtractionResult = JSON.parse(submission.extracted_json);

  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <h1 className="text-2xl font-bold text-neutral-900">Confirm your event</h1>
      <p className="mt-2 text-sm text-neutral-600">
        From {submission.from_email}. We've read the following out of your email — check it against the original
        before publishing.
      </p>

      <form action={confirmEmailSubmissionAction} className="mt-6 flex flex-col gap-3">
        <input type="hidden" name="token" value={token} />
        <label className="text-sm font-medium text-neutral-700">
          Title *
          <input name="titleEn" required defaultValue={extraction.title.value ?? ""} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
        </label>
        <label className="text-sm font-medium text-neutral-700">
          Date *
          <input name="startDate" type="date" required defaultValue={extraction.dates.value?.[0] ?? ""} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
          {extraction.dates.ambiguous && <span className="mt-1 block text-xs text-amber-600">⚠ {extraction.dates.note ?? "This date looked ambiguous — please double-check it."}</span>}
        </label>
        <label className="text-sm font-medium text-neutral-700">
          Time
          <input name="startTime" type="time" defaultValue={extraction.time.value ?? "09:00"} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
        </label>
        <label className="text-sm font-medium text-neutral-700">
          Venue
          <input name="venueName" defaultValue={extraction.venue.value ?? ""} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
        </label>
        <label className="text-sm font-medium text-neutral-700">
          Price
          <select name="priceType" defaultValue={extraction.price.value?.type ?? "free"} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2">
            <option value="free">Free</option>
            <option value="paid">Paid</option>
            <option value="donation">Donation</option>
          </select>
        </label>

        {extraction.warnings.length > 0 && (
          <ul className="list-disc rounded-lg bg-amber-50 p-3 pl-7 text-sm text-amber-700">
            {extraction.warnings.map((w, i) => <li key={i}>{w}</li>)}
          </ul>
        )}

        <div className="flex items-start gap-2 rounded-lg bg-neutral-50 p-3 text-sm">
          <input id="confirmed" type="checkbox" name="confirmed" required className="mt-0.5" />
          <label htmlFor="confirmed" className="text-neutral-700">
            I've checked these details against the original email and they're correct.
          </label>
        </div>

        <button type="submit" className="self-start rounded-full bg-emerald-800 px-6 py-3 font-semibold text-white">
          Publish (send for review)
        </button>
      </form>
    </div>
  );
}
