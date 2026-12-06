import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { resolveFeed, type FeedType } from "./resolve";
import { toIcs, toJsonFeed, toRssFeed } from "./formats";
import { APP_CONFIG } from "@/config/app";
import { rateLimit, clientIp } from "../rate-limit";

type Format = "ics" | "json" | "rss";

function splitParam(raw: string): { slug: string; format: Format } {
  const m = /\.(ics|json|rss)$/.exec(raw);
  if (!m) return { slug: raw, format: "ics" };
  return { slug: raw.slice(0, -m[0].length), format: m[1] as Format };
}

/** Builds a Next.js route GET handler for one feed type (category, neighbourhood, venue, organizer, season, personal). */
export function createFeedRouteHandler(type: FeedType) {
  return async function GET(req: NextRequest, context: { params: Promise<{ param: string }> }) {
    const ip = clientIp(req.headers);
    const limit = rateLimit(`feed:${type}:${ip}`, 60, 60_000); // 60 requests/minute/IP/feed-type
    if (!limit.allowed) {
      return new NextResponse("Too many requests", { status: 429, headers: { "Retry-After": "60" } });
    }

    const { param: rawParam } = await context.params;
    const { slug, format } = splitParam(rawParam);
    const resolved = resolveFeed(type, slug);

    if (!resolved.found) {
      return new NextResponse("Feed not found", { status: 404 });
    }
    if (resolved.revoked) {
      return new NextResponse("This personal feed link has been revoked.", { status: 410 });
    }

    const feedUrl = `${APP_CONFIG.siteUrl}${req.nextUrl.pathname}`;
    const body =
      format === "json"
        ? JSON.stringify(toJsonFeed(resolved, { feedUrl }), null, 2)
        : format === "rss"
          ? toRssFeed(resolved, { feedUrl })
          : toIcs(resolved, { feedUrl });

    const contentType =
      format === "json"
        ? "application/json; charset=utf-8"
        : format === "rss"
          ? "application/rss+xml; charset=utf-8"
          : "text/calendar; charset=utf-8";

    const etag = `"${crypto.createHash("sha1").update(body).digest("hex")}"`;
    const ifNoneMatch = req.headers.get("if-none-match");
    if (ifNoneMatch === etag) {
      return new NextResponse(null, { status: 304, headers: { ETag: etag } });
    }

    const headers: Record<string, string> = {
      "Content-Type": contentType,
      ETag: etag,
      "Cache-Control": type === "personal" ? "private, no-store" : "public, max-age=300, must-revalidate",
    };
    if (format === "ics") {
      headers["Content-Disposition"] = `inline; filename="${slug || "feed"}.ics"`;
    }
    return new NextResponse(body, { status: 200, headers });
  };
}
