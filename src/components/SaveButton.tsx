"use client";
import { useState, useTransition } from "react";
import { toggleSaveEvent } from "@/app/events/actions";

export default function SaveButton({
  eventId,
  slug,
  initialSaved,
  labelSave,
  labelSaved,
}: {
  eventId: string;
  slug: string;
  initialSaved: boolean;
  labelSave: string;
  labelSaved: string;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [pending, startTransition] = useTransition();

  return (
    <button
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await toggleSaveEvent(eventId, slug);
          setSaved(result.saved);
        })
      }
      aria-pressed={saved}
      className={
        "inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition " +
        (saved
          ? "border-emerald-700 bg-emerald-700 text-white"
          : "border-neutral-300 text-neutral-700 hover:border-emerald-700 hover:text-emerald-800")
      }
    >
      <span aria-hidden>{saved ? "★" : "☆"}</span>
      {saved ? labelSaved : labelSave}
    </button>
  );
}
