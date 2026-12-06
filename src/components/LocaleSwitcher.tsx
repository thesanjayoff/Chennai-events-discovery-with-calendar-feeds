"use client";
import { useRouter } from "next/navigation";
import { LOCALE_COOKIE } from "@/lib/i18n/shared";
import type { Locale } from "@/config/app";

export default function LocaleSwitcher({ current, label }: { current: Locale; label: string }) {
  const router = useRouter();
  function toggle() {
    const next: Locale = current === "en" ? "ta" : "en";
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000`;
    router.refresh();
  }
  return (
    <button
      onClick={toggle}
      className="rounded-full border border-white/30 px-3 py-1 text-sm font-medium text-white hover:bg-white/10"
      aria-label="Switch language"
    >
      {label}
    </button>
  );
}
