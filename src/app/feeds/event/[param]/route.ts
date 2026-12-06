import { NextRequest, NextResponse } from "next/server";
import { getEventBySlug, getVenue, getCategory } from "@/lib/data/queries";
import { buildCalendar, addEventToCalendar } from "@/lib/ical/feed";
import { APP_CONFIG } from "@/config/app";

export async function GET(req: NextRequest, context: { params: Promise<{ param: string }> }) {
  const { param } = await context.params;
  const slug = param.replace(/\.ics$/, "");
  const event = getEventBySlug(slug);
  if (!event || event.moderation_status !== "approved") {
    return new NextResponse("Event not found", { status: 404 });
  }
  const venue = getVenue(event.venue_id);
  const category = getCategory(event.category_id);
  const calendar = buildCalendar({ name: event.title_en, feedUrl: `${APP_CONFIG.siteUrl}${req.nextUrl.pathname}` });
  addEventToCalendar(calendar, event, {
    venueName: venue?.name_en,
    venueAddress: venue?.address,
    lat: venue?.lat,
    lng: venue?.lng,
    categoryName: category?.name_en,
  });
  return new NextResponse(calendar.toString(), {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}.ics"`,
      "Cache-Control": "public, max-age=300",
    },
  });
}
