"use client";
import { useState, useTransition } from "react";
import { triggerDigests, triggerTestPush } from "./actions";

export default function NotificationTriggers() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<string | null>(null);

  return (
    <div className="mt-4 flex flex-wrap gap-3">
      <button
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const r = await triggerDigests();
            setResult(`Digests: sent ${r.sent}, skipped ${r.skipped} (not yet due). Content was logged to the server console.`);
          })
        }
        className="rounded-full bg-emerald-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        Send due digests now
      </button>
      <button
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const r = await triggerTestPush();
            setResult(`Test push: sent ${r.sent}, removed ${r.removed} stale subscription(s).`);
          })
        }
        className="rounded-full border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 disabled:opacity-50"
      >
        Send test push to all subscribers
      </button>
      {result && <p className="w-full text-sm text-neutral-600">{result}</p>}
    </div>
  );
}
