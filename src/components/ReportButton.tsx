"use client";
import { useState, useTransition } from "react";
import { submitReport } from "@/app/events/actions";

export default function ReportButton({ eventId, label }: { eventId: string; label: string }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  if (done) {
    return <p className="text-sm text-emerald-700">Thanks — our moderators will look into this shortly.</p>;
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="text-sm font-medium text-neutral-500 underline hover:text-red-700">
        {label}
      </button>
    );
  }

  return (
    <form
      className="mt-2 flex flex-col gap-2 rounded-lg border border-neutral-200 p-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        startTransition(async () => {
          await submitReport(
            eventId,
            String(form.get("reason") ?? "other"),
            String(form.get("details") ?? ""),
            String(form.get("contact") ?? "")
          );
          setDone(true);
        });
      }}
    >
      <label className="font-medium">What's wrong?</label>
      <select name="reason" className="rounded border border-neutral-300 px-2 py-1">
        <option value="wrong_date_time">Wrong date or time</option>
        <option value="wrong_venue">Wrong venue</option>
        <option value="cancelled">Actually cancelled / postponed</option>
        <option value="scam">Looks like a scam</option>
        <option value="duplicate">Duplicate of another listing</option>
        <option value="other">Something else</option>
      </select>
      <textarea name="details" placeholder="Details (optional)" className="rounded border border-neutral-300 px-2 py-1" rows={2} />
      <input name="contact" placeholder="Your email, if you'd like a reply (optional)" className="rounded border border-neutral-300 px-2 py-1" />
      <div className="flex gap-2">
        <button disabled={pending} type="submit" className="rounded bg-red-600 px-3 py-1.5 text-white">Submit</button>
        <button type="button" onClick={() => setOpen(false)} className="rounded px-3 py-1.5 text-neutral-500">Cancel</button>
      </div>
    </form>
  );
}
