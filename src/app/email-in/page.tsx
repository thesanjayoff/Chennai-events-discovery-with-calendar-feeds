"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { receiveEmailAction, type ReceiveEmailResponse } from "./actions";
import { APP_CONFIG } from "@/config/app";

export default function EmailInPage() {
  const [result, setResult] = useState<ReceiveEmailResponse | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <h1 className="text-2xl font-bold text-neutral-900">Submit an event by email</h1>
      <p className="mt-2 text-sm text-neutral-600">
        Forward an event announcement to <strong>{APP_CONFIG.emailInAddress}</strong> and we'll read it the same way
        a poster upload gets read — nothing publishes until you confirm the extracted details by clicking the
        confirmation link we send back.
      </p>
      <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-700">
        This demo environment has no live mailbox wired up, so this form simulates what an inbound email would
        trigger. In production, an email provider's inbound webhook (e.g. SendGrid Inbound Parse) would call this
        same code path directly.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(async () => setResult(await receiveEmailAction(fd)));
        }}
        className="mt-6 flex flex-col gap-3"
      >
        <label className="text-sm font-medium text-neutral-700">
          From
          <input name="fromEmail" type="email" required placeholder="you@example.org" className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
        </label>
        <label className="text-sm font-medium text-neutral-700">
          Subject
          <input name="subject" className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
        </label>
        <label className="text-sm font-medium text-neutral-700">
          Body
          <textarea name="bodyText" rows={6} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" placeholder="Paste or type the event announcement text here" />
        </label>
        <label className="text-sm font-medium text-neutral-700">
          Poster attachment (optional)
          <input type="file" name="poster" accept="image/png,image/jpeg,image/webp" className="mt-1 block text-sm" />
        </label>
        <button disabled={pending} className="self-start rounded-full bg-emerald-800 px-5 py-2.5 font-semibold text-white disabled:opacity-50">
          {pending ? "Sending…" : "Send (simulate)"}
        </button>
      </form>

      {result && !result.ok && <p className="mt-4 text-sm text-red-600">{result.error}</p>}
      {result?.ok && (
        <div className="mt-4 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
          Received. In production we'd email a confirmation link back to the sender — here it is directly:
          <Link href={`/email-in/confirm/${result.confirmToken}`} className="mt-1 block font-medium underline">
            Confirm and publish this event →
          </Link>
        </div>
      )}
    </div>
  );
}
