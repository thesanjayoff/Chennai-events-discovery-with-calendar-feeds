import Link from "next/link";
import { getDictionary } from "@/lib/i18n";
import type { Locale } from "@/config/app";
import { APP_NAME } from "@/config/app";

export default function SiteFooter({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  return (
    <footer className="mt-16 border-t border-neutral-200 bg-neutral-50 py-8 text-sm text-neutral-600">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between">
        <p>
          © {new Date().getFullYear()} {APP_NAME}. {locale === "ta" ? "விளம்பரம் இல்லை. கண்காணிப்பு இல்லை." : "No ads. No tracking."}
        </p>
        <div className="flex flex-wrap gap-4">
          <Link href="/notifications" className="hover:underline">{locale === "ta" ? "அறிவிப்புகள்" : "Notifications"}</Link>
          <Link href="/about#privacy" className="hover:underline">{t("footer.privacy")}</Link>
          <Link href="/about#guidelines" className="hover:underline">{t("footer.guidelines")}</Link>
          <Link href="/about#api" className="hover:underline">{t("footer.api")}</Link>
          <Link href="/about#sources" className="hover:underline">{t("footer.sourcePolicy")}</Link>
        </div>
      </div>
    </footer>
  );
}
