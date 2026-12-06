import { listCategories, listNeighbourhoods } from "@/lib/data/queries";
import { getLocale } from "@/lib/i18n";
import { pickLocalized } from "@/lib/i18n/shared";
import { getPublicVapidKey } from "@/lib/push";
import { subscribeToDigest } from "./actions";
import PushSubscribeButton from "@/components/PushSubscribeButton";

export default async function NotificationsPage() {
  const locale = await getLocale();
  const categories = listCategories();
  const neighbourhoods = listNeighbourhoods();
  const vapidPublicKey = getPublicVapidKey();

  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <h1 className="text-2xl font-bold text-neutral-900">Stay updated</h1>
      <p className="mt-2 text-sm text-neutral-600">
        We'd rather you add an event straight to your calendar than rely on a reminder — but if you want a heads-up
        about new matching events, pick a channel below. No marketing, no third-party trackers, unsubscribe anytime.
      </p>

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-neutral-900">Email digest</h2>
        <p className="mt-1 text-sm text-neutral-500">
          A plain summary of upcoming matching events, daily or weekly. (This demo environment has no live email
          provider — digests are generated on the server and logged rather than actually emailed; see the README.)
        </p>
        <form action={subscribeToDigest} className="mt-3 flex flex-col gap-3">
          <input name="email" type="email" required placeholder="you@example.org" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <select name="category" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm">
              <option value="">Any category</option>
              {categories.map((c) => <option key={c.id} value={c.slug}>{pickLocalized(locale, c.name_en, c.name_ta)}</option>)}
            </select>
            <select name="neighbourhood" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm">
              <option value="">Any neighbourhood</option>
              {neighbourhoods.map((n) => <option key={n.id} value={n.slug}>{pickLocalized(locale, n.name_en, n.name_ta)}</option>)}
            </select>
          </div>
          <select name="frequency" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm">
            <option value="weekly">Weekly</option>
            <option value="daily">Daily</option>
          </select>
          <button type="submit" className="self-start rounded-full bg-emerald-800 px-5 py-2.5 text-sm font-semibold text-white">
            Subscribe
          </button>
        </form>
      </section>

      <section className="mt-10 border-t border-neutral-200 pt-8">
        <h2 className="text-lg font-semibold text-neutral-900">Browser push notifications</h2>
        <p className="mt-1 text-sm text-neutral-500">
          Get a notification in this browser for reminders and event updates — no email needed.
        </p>
        <div className="mt-3">
          <PushSubscribeButton vapidPublicKey={vapidPublicKey} />
        </div>
      </section>
    </div>
  );
}
