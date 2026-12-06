"use client";
import { useState } from "react";

export default function TicketLink({ url, risk, label }: { url: string; risk: { risky: boolean; reasons: string[] }; label: string }) {
  const [confirmed, setConfirmed] = useState(false);

  if (!risk.risky || confirmed) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="rounded-full bg-amber-400 px-5 py-2.5 font-semibold text-emerald-950 hover:bg-amber-300"
      >
        {label}
      </a>
    );
  }

  return (
    <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
      <p className="font-medium">This ticket link looks risky:</p>
      <ul className="mt-1 list-disc pl-5">
        {risk.reasons.map((r, i) => <li key={i}>{r}</li>)}
      </ul>
      <button onClick={() => setConfirmed(true)} className="mt-2 rounded-full border border-red-400 px-3 py-1 text-xs font-medium text-red-700">
        I understand, show the link anyway
      </button>
    </div>
  );
}
