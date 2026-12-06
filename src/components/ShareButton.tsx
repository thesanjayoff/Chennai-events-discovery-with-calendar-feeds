"use client";
import { useState } from "react";

export default function ShareButton({ title, url, label }: { title: string; url: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        if (typeof navigator !== "undefined" && navigator.share) {
          try {
            await navigator.share({ title, url });
            return;
          } catch {
            /* user cancelled share sheet; fall through to clipboard */
          }
        }
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 hover:border-emerald-700 hover:text-emerald-800"
    >
      {copied ? "Link copied" : label}
    </button>
  );
}
