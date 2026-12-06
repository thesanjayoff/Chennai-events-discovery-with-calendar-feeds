"use client";
import { useEffect, useState, useTransition } from "react";
import { savePushSubscription, removePushSubscription } from "@/app/notifications/actions";

function urlBase64ToUint8Array(base64: string): ArrayBuffer {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const base64Safe = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64Safe);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0))).buffer;
}

export default function PushSubscribeButton({ vapidPublicKey }: { vapidPublicKey: string }) {
  const [status, setStatus] = useState<"unknown" | "subscribed" | "unsubscribed" | "unsupported">("unknown");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      setStatus("unsupported");
      return;
    }
    navigator.serviceWorker.ready.then(async (reg) => {
      const sub = await reg.pushManager.getSubscription();
      setStatus(sub ? "subscribed" : "unsubscribed");
    });
  }, []);

  function subscribe() {
    startTransition(async () => {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });
      await savePushSubscription(JSON.stringify(sub.toJSON()), "{}");
      setStatus("subscribed");
    });
  }

  function unsubscribe() {
    startTransition(async () => {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setStatus("unsubscribed");
    });
  }

  if (status === "unsupported") {
    return <p className="text-sm text-neutral-500">Push notifications aren't supported in this browser.</p>;
  }

  return (
    <button
      disabled={pending || status === "unknown"}
      onClick={status === "subscribed" ? unsubscribe : subscribe}
      className="rounded-full bg-emerald-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
    >
      {status === "subscribed" ? "Turn off push notifications" : "Enable push notifications"}
    </button>
  );
}
