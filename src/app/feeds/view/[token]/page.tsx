import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { APP_CONFIG } from "@/config/app";
import { regenerateFeed, revokeFeed } from "../../actions";
import { getDictionary, getLocale } from "@/lib/i18n";

export default async function ViewFeedPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const row = db.prepare(`SELECT * FROM personal_feeds WHERE secret_token = ?`).get(token) as
    | { label: string | null; revoked: number; source_mode: string }
    | undefined;
  if (!row) notFound();

  const locale = await getLocale();
  const t = getDictionary(locale);
  const icsUrl = `${APP_CONFIG.siteUrl}/feeds/personal/${token}.ics`;
  const webcalUrl = icsUrl.replace(/^https?:\/\//, "webcal://");
  const jsonUrl = `${APP_CONFIG.siteUrl}/feeds/personal/${token}.json`;
  const qr = await QRCode.toDataURL(icsUrl, { margin: 1, width: 240 });

  return (
    <div className="mx-auto max-w-xl px-4 py-10">
      <h1 className="text-2xl font-bold text-neutral-900">{row.label ?? "Your feed"}</h1>
      {row.revoked === 1 ? (
        <p className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-red-700">
          This feed link has been revoked and will no longer update. Create a new one if you need it again.
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm text-neutral-500">
            Keep this link private — anyone with it can see this feed, and we never log it in full or let search
            engines index it.
          </p>

          <div className="mt-6 flex flex-col items-center gap-3 rounded-xl border border-neutral-200 p-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="QR code for this calendar feed" width={200} height={200} />
            <p className="text-xs text-neutral-400">Scan to subscribe on a phone</p>
          </div>

          <dl className="mt-6 space-y-3 text-sm">
            <div>
              <dt className="font-medium text-neutral-700">{t("feeds.webcal")}</dt>
              <dd><a className="break-all text-emerald-700 underline" href={webcalUrl}>{webcalUrl}</a></dd>
            </div>
            <div>
              <dt className="font-medium text-neutral-700">{t("feeds.ics")}</dt>
              <dd><a className="break-all text-emerald-700 underline" href={icsUrl}>{icsUrl}</a></dd>
            </div>
            <div>
              <dt className="font-medium text-neutral-700">{t("feeds.json")}</dt>
              <dd><a className="break-all text-emerald-700 underline" href={jsonUrl}>{jsonUrl}</a></dd>
            </div>
          </dl>

          <p className="mt-4 text-xs text-neutral-400">{t("feeds.refreshNote")}</p>

          <div className="mt-6 flex gap-3">
            <form action={regenerateFeed.bind(null, token)}>
              <button className="rounded-full border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700">
                Regenerate link
              </button>
            </form>
            <form action={revokeFeed.bind(null, token)}>
              <button className="rounded-full border border-red-300 px-4 py-2 text-sm font-medium text-red-700">
                Revoke
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
