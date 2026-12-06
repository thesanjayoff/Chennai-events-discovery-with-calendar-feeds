"use client";
import { useState, useTransition } from "react";
import { extractPosterAction, submitEventAction, type ExtractResponse } from "@/app/submit/actions";

interface Props {
  categories: { slug: string; label: string }[];
  venueNames: string[];
  t: Record<string, string>;
}

function ConfidenceBadge({ confidence }: { confidence: number }) {
  if (confidence >= 0.75) return <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-xs text-emerald-700">high confidence</span>;
  if (confidence > 0) return <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-700">low confidence — check this</span>;
  return null;
}

export default function SubmitForm({ categories, venueNames, t }: Props) {
  const [extraction, setExtraction] = useState<ExtractResponse | null>(null);
  const [posterUrl, setPosterUrl] = useState("");
  const [pending, startTransition] = useTransition();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fields, setFields] = useState({
    titleEn: "", dateStr: "", timeStr: "", venueName: "", priceType: "free", priceMin: "", priceMax: "",
  });
  const usedExtraction = !!extraction?.extraction;

  function runExtraction(form: HTMLFormElement) {
    const fd = new FormData(form);
    startTransition(async () => {
      const result = await extractPosterAction(fd);
      setExtraction(result);
      if (result.posterUrl) setPosterUrl(result.posterUrl);
      if (result.ok && result.extraction) {
        const ex = result.extraction;
        setFields((f) => ({
          ...f,
          titleEn: ex.title.value ?? f.titleEn,
          dateStr: ex.dates.value?.[0] ?? f.dateStr,
          timeStr: ex.time.value ?? f.timeStr,
          venueName: ex.venue.value ?? f.venueName,
          priceType: ex.price.value?.type ?? f.priceType,
          priceMin: ex.price.value?.min != null ? String(ex.price.value.min) : f.priceMin,
          priceMax: ex.price.value?.max != null ? String(ex.price.value.max) : f.priceMax,
        }));
      }
    });
  }

  return (
    <div>
      <div className="mt-6 rounded-xl border border-dashed border-neutral-300 p-4">
        <h2 className="text-sm font-semibold text-neutral-900">{t.poster}</h2>
        <p className="mt-1 text-xs text-neutral-500">{t.posterHint}</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runExtraction(e.currentTarget);
          }}
          className="mt-3 flex flex-col gap-2"
        >
          <input type="file" name="poster" accept="image/png,image/jpeg,image/webp" className="text-sm" />
          <textarea
            name="pastedText"
            rows={3}
            placeholder="Or paste the poster's text here (English, Tamil, or mixed)"
            className="rounded border border-neutral-300 px-2 py-1.5 text-sm"
          />
          <button disabled={pending} type="submit" className="self-start rounded-full bg-neutral-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
            {pending ? "Reading…" : "Try auto-fill from this"}
          </button>
        </form>

        {extraction && !extraction.ok && <p className="mt-2 text-sm text-red-600">{extraction.error}</p>}
        {extraction?.extraction && (
          <div className="mt-3 rounded-lg bg-neutral-50 p-3 text-sm">
            <p className="font-medium text-neutral-700">Extracted (review below before submitting):</p>
            <ul className="mt-1 space-y-1 text-neutral-600">
              <li>Title: {extraction.extraction.title.value ?? "—"}<ConfidenceBadge confidence={extraction.extraction.title.confidence} /></li>
              <li>Date: {extraction.extraction.dates.value?.join(", ") ?? "—"}<ConfidenceBadge confidence={extraction.extraction.dates.confidence} /></li>
              <li>Time: {extraction.extraction.time.value ?? "—"}<ConfidenceBadge confidence={extraction.extraction.time.confidence} /></li>
              <li>Venue: {extraction.extraction.venue.value ?? "—"}<ConfidenceBadge confidence={extraction.extraction.venue.confidence} /></li>
              <li>Price: {extraction.extraction.price.value ? JSON.stringify(extraction.extraction.price.value) : "—"}<ConfidenceBadge confidence={extraction.extraction.price.confidence} /></li>
            </ul>
            {extraction.extraction.warnings.length > 0 && (
              <ul className="mt-2 list-disc pl-5 text-amber-700">
                {extraction.extraction.warnings.map((w, i) => <li key={i}>{w}</li>)}
              </ul>
            )}
          </div>
        )}
      </div>

      <form
        action={async (fd) => {
          setSubmitError(null);
          const result = await submitEventAction(fd);
          if (result && "ok" in result && !result.ok) setSubmitError(result.error ?? "Something went wrong.");
        }}
        className="mt-6 flex flex-col gap-4"
      >
        <input type="hidden" name="posterUrl" value={posterUrl} />
        <input type="hidden" name="usedExtraction" value={usedExtraction ? "1" : "0"} />

        <label className="text-sm font-medium text-neutral-700">
          {t.titleEn} *
          <input name="titleEn" required value={fields.titleEn} onChange={(e) => setFields((f) => ({ ...f, titleEn: e.target.value }))} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
        </label>
        <label className="text-sm font-medium text-neutral-700">
          {t.titleTa}
          <input name="titleTa" className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
        </label>
        <label className="text-sm font-medium text-neutral-700">
          {t.descriptionEn}
          <textarea name="descriptionEn" rows={3} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
        </label>
        <label className="text-sm font-medium text-neutral-700">
          {t.descriptionTa}
          <textarea name="descriptionTa" rows={3} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
        </label>

        <label className="text-sm font-medium text-neutral-700">
          Category
          <select name="category" className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2">
            {categories.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
          </select>
        </label>

        <div className="flex items-center gap-2">
          <input id="online" type="checkbox" name="online" />
          <label htmlFor="online" className="text-sm text-neutral-700">This is an online event</label>
        </div>
        <label className="text-sm font-medium text-neutral-700">
          Stream link (if online)
          <input name="streamUrl" type="url" placeholder="https://" className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
        </label>

        <label className="text-sm font-medium text-neutral-700">
          {t.venue}
          <input
            name="venueName"
            list="venue-suggestions"
            value={fields.venueName}
            onChange={(e) => setFields((f) => ({ ...f, venueName: e.target.value }))}
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2"
          />
          <datalist id="venue-suggestions">
            {venueNames.map((v) => <option key={v} value={v} />)}
          </datalist>
        </label>
        <label className="text-sm font-medium text-neutral-700">
          Venue address (only needed if it's a new venue)
          <input name="venueAddress" className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm font-medium text-neutral-700">
            {t.startDate} *
            <input name="startDate" type="date" required value={fields.dateStr} onChange={(e) => setFields((f) => ({ ...f, dateStr: e.target.value }))} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
          </label>
          <label className="text-sm font-medium text-neutral-700">
            Start time
            <input name="startTime" type="time" value={fields.timeStr} onChange={(e) => setFields((f) => ({ ...f, timeStr: e.target.value }))} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
          </label>
          <label className="text-sm font-medium text-neutral-700">
            {t.endDate}
            <input name="endDate" type="date" className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
          </label>
          <label className="text-sm font-medium text-neutral-700">
            End time
            <input name="endTime" type="time" className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
          </label>
        </div>
        <div className="flex items-center gap-2">
          <input id="allDay" type="checkbox" name="allDay" />
          <label htmlFor="allDay" className="text-sm text-neutral-700">All-day event</label>
        </div>

        <div className="flex items-center gap-2">
          <input id="recurring" type="checkbox" name="recurring" />
          <label htmlFor="recurring" className="text-sm font-medium text-neutral-700">{t.recurring}</label>
        </div>
        <fieldset className="flex flex-wrap gap-3 text-sm">
          {[["MO", "Mon"], ["TU", "Tue"], ["WE", "Wed"], ["TH", "Thu"], ["FR", "Fri"], ["SA", "Sat"], ["SU", "Sun"]].map(([v, l]) => (
            <label key={v} className="flex items-center gap-1">
              <input type="checkbox" name="recurDays" value={v} /> {l}
            </label>
          ))}
        </fieldset>

        <div className="grid grid-cols-3 gap-3">
          <label className="text-sm font-medium text-neutral-700">
            Price
            <select name="priceType" value={fields.priceType} onChange={(e) => setFields((f) => ({ ...f, priceType: e.target.value }))} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2">
              <option value="free">Free</option>
              <option value="paid">Paid</option>
              <option value="donation">Donation</option>
            </select>
          </label>
          <label className="text-sm font-medium text-neutral-700">
            Min ₹
            <input name="priceMin" type="number" value={fields.priceMin} onChange={(e) => setFields((f) => ({ ...f, priceMin: e.target.value }))} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
          </label>
          <label className="text-sm font-medium text-neutral-700">
            Max ₹
            <input name="priceMax" type="number" value={fields.priceMax} onChange={(e) => setFields((f) => ({ ...f, priceMax: e.target.value }))} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
          </label>
        </div>
        <label className="text-sm font-medium text-neutral-700">
          Ticket / registration link
          <input name="ticketUrl" type="url" placeholder="https://" className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
        </label>

        <fieldset className="flex gap-4 text-sm">
          <legend className="mb-1 font-medium text-neutral-700">Language</legend>
          {["Tamil", "English", "Hindi", "Mixed"].map((l) => (
            <label key={l} className="flex items-center gap-1">
              <input type="checkbox" name="languages" value={l} /> {l}
            </label>
          ))}
        </fieldset>

        <label className="text-sm font-medium text-neutral-700">
          Age suitability
          <select name="ageSuitability" className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2">
            <option value="all_ages">All ages</option>
            <option value="kids">Kids-focused</option>
            <option value="13_plus">13+</option>
            <option value="18_plus">18+</option>
          </select>
        </label>

        <fieldset className="flex gap-4 text-sm">
          <legend className="mb-1 font-medium text-neutral-700">Accessibility</legend>
          <label className="flex items-center gap-1"><input type="checkbox" name="a11y_wheelchair" /> Wheelchair access</label>
          <label className="flex items-center gap-1"><input type="checkbox" name="a11y_hearing" /> Hearing support</label>
          <label className="flex items-center gap-1"><input type="checkbox" name="a11y_sign" /> Sign language</label>
        </fieldset>

        <label className="text-sm font-medium text-neutral-700">
          Poster image credit (if uploaded)
          <input name="posterCredit" placeholder="e.g. Courtesy of the organizer" className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
        </label>

        {usedExtraction && (
          <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm">
            <input id="confirmedExtraction" type="checkbox" name="confirmedExtraction" required className="mt-0.5" />
            <label htmlFor="confirmedExtraction" className="text-amber-800">
              I've checked the auto-filled fields above against the original poster/text and they're correct.
            </label>
          </div>
        )}

        {submitError && <p className="text-sm text-red-600">{submitError}</p>}

        <button type="submit" className="self-start rounded-full bg-emerald-800 px-6 py-3 font-semibold text-white">
          {t.submit}
        </button>
      </form>
    </div>
  );
}
