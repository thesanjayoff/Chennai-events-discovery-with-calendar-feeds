/**
 * Single source of truth for the app's identity. Change APP_NAME (and the
 * rest of this file) to re-brand the whole product — translation files,
 * email templates, feed titles, and the PWA manifest all read from here.
 */
export const APP_NAME = "Nigazhvu";
export const APP_TAGLINE_EN = "Chennai's events, on your calendar";
export const APP_TAGLINE_TA = "சென்னையின் நிகழ்வுகள், உங்கள் நாள்காட்டியில்";

export const APP_CONFIG = {
  name: APP_NAME,
  shortName: APP_NAME,
  description:
    "A permissioned, community-run guide to Chennai's concerts, talks, workshops, festivals, theatre, dance, exhibitions, tech meetups, college fests and community events — with calendar feeds that stay up to date.",
  city: "Chennai",
  timezone: "Asia/Kolkata",
  locales: ["en", "ta"] as const,
  defaultLocale: "en" as const,
  // Used to build absolute URLs for feeds, JSON-LD, and emails.
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  // Mailbox used for the email-in ingestion channel (documented, not necessarily live).
  emailInAddress: process.env.EMAIL_IN_ADDRESS ?? "events@nigazhvu.in",
  supportEmail: process.env.SUPPORT_EMAIL ?? "hello@nigazhvu.in",
  themeColor: "#0f5132",
  backgroundColor: "#ffffff",
};

export type Locale = (typeof APP_CONFIG.locales)[number];
