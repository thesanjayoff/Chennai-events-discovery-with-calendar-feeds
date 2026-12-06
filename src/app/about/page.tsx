import Link from "next/link";
import { APP_NAME, APP_CONFIG } from "@/config/app";

export const metadata = { title: `About — ${APP_NAME}` };

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 text-neutral-700">
      <h1 className="text-3xl font-bold text-neutral-900">About {APP_NAME}</h1>
      <p className="mt-3">
        {APP_NAME} is a non-commercial events listing and calendar-feed service for Chennai. It does not run ads,
        does not sell data, and does not take a cut of ticket sales — every paid event links out to the organizer's
        own ticketing. If you run or attend events in Chennai and something here is wrong, use "report a problem" on
        the event page, or write to{" "}
        <a href={`mailto:${APP_CONFIG.emailInAddress}`} className="underline">{APP_CONFIG.emailInAddress}</a>.
      </p>

      <h2 id="sources" className="mt-10 text-xl font-semibold text-neutral-900">Where listings come from</h2>
      <p className="mt-2">
        Only from sources we're allowed to use:
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>Organizers submitting their own events directly.</li>
        <li>A poster, forwarded email, or pasted text an organizer or trusted curator gives us — read by an
          automated extractor, but <strong>nothing publishes without a human confirming it</strong> against the
          original.</li>
        <li>An ICS, RSS, or schema.org JSON-LD feed the site owner has explicitly agreed we can import — every
          source we poll has a recorded permission note, visible to moderators at <code>/admin/sources</code>.
          We identify ourselves with our own User-Agent, respect <code>robots.txt</code>, poll politely, and use
          conditional requests so unchanged feeds cost the source nothing extra.</li>
        <li>Trusted community curators crediting the original source.</li>
      </ul>
      <p className="mt-2">
        We do <strong>not</strong> scrape Instagram, Facebook, WhatsApp, BookMyShow, Meetup, Eventbrite, or any
        site whose terms or <code>robots.txt</code> disallow it, and we do not build on their APIs.
      </p>

      <h2 id="guidelines" className="mt-10 text-xl font-semibold text-neutral-900">Content guidelines</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>No hate speech, illegal content, scams, or deliberately misleading claims.</li>
        <li>Accuracy over volume: a wrong date or venue is the worst failure a listings site can have. When a
          moderator is unsure, the right move is to reject and ask the organizer to resubmit, not guess.</li>
        <li>We credit sources and never claim someone else's description or poster as our own. Poster images are
          only used with the organizer's permission.</li>
        <li>Paid events from an unverified organizer get an automatic fraud warning; organizers with several paid
          events and no verification get flagged for manual review.</li>
        <li>Political, religious, and age-restricted events are allowed if they're factual and non-inflammatory.</li>
        <li>Anyone can ask for a correction or takedown of their own event or poster.</li>
      </ul>

      <h2 id="privacy" className="mt-10 text-xl font-semibold text-neutral-900">Privacy</h2>
      <p className="mt-2">
        {APP_NAME} collects the minimum it needs to work, in line with India's Digital Personal Data Protection
        Act: no ad trackers, no third-party analytics scripts, no individual-level tracking. "Interested" counts
        are anonymous aggregates, never tied to a person. Browsing without an account uses a random device cookie
        that is never linked to your identity. Organizer contact details stay private unless the organizer
        chooses to publish them. Personal calendar-feed links use long random tokens that are never logged in full
        or indexed by search engines, and you can regenerate or revoke one at any time from{" "}
        <Link href="/feeds" className="underline">/feeds</Link>. You can ask us to delete your account and its data
        at any time by writing to {APP_CONFIG.emailInAddress}.
      </p>
      <p className="mt-2 text-neutral-500">
        இந்தத் தளம் விளம்பரங்கள் அல்லது தனிநபர் கண்காணிப்பு எதையும் பயன்படுத்துவதில்லை. உங்கள் தரவு விற்கப்படாது.
        ("This site uses no ads or individual tracking. Your data is never sold.")
      </p>

      <h2 id="api" className="mt-10 text-xl font-semibold text-neutral-900">Calendar feeds &amp; public API</h2>
      <p className="mt-2">
        Every feed is available as iCalendar (<code>.ics</code>), JSON, and RSS at the same URL with a different
        extension — e.g. <code>/feeds/category/music.ics</code>, <code>.json</code>, or <code>.rss</code>. Feed
        types: <code>category</code>, <code>neighbourhood</code>, <code>venue</code>, <code>organizer</code>,{" "}
        <code>season</code>, and <code>personal/[token]</code> (created at <Link href="/feeds/new" className="underline">/feeds/new</Link>).
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>ICS responses are RFC 5545/7986-compliant: stable UIDs, <code>SEQUENCE</code> bumped on every update,
          <code>STATUS:CANCELLED</code> for cancellations, UTC timestamps (Asia/Kolkata has no DST, so this is
          unambiguous without a VTIMEZONE block), folded to 75 octets.</li>
        <li>Responses carry <code>ETag</code>/<code>Last-Modified</code> and honour conditional requests; feeds are
          rate-limited per IP.</li>
        <li>Calendar apps differ in how often they re-poll a subscribed feed (see the README for what we observed
          in Google Calendar, Apple Calendar, Outlook, and Thunderbird) — we can't control that, only set a
          <code>REFRESH-INTERVAL</code> hint.</li>
        <li>Event pages also carry schema.org <code>Event</code> JSON-LD for search engines, per Google's
          structured-data guidance.</li>
      </ul>

      <h2 className="mt-10 text-xl font-semibold text-neutral-900">Known limits</h2>
      <p className="mt-2">
        This build runs on demo data in a development environment: no live poster test set, no real organizer
        pilot, and no production email/SMS provider are available here. Honest results and gaps are documented in
        the project README rather than claimed as tested.
      </p>
    </div>
  );
}
