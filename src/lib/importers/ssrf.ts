import dns from "node:dns/promises";
import net from "node:net";

/**
 * Blocks requests to private/loopback/link-local/reserved address space —
 * including via DNS resolution (so "a public hostname that resolves to
 * 127.0.0.1" is caught, not just literal IPs in the URL) — and to any
 * redirect hop that lands there. Only http/https are allowed.
 */
export class SsrfBlockedError extends Error {}

function isBlockedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    if (a === 127) return true; // loopback
    if (a === 10) return true; // private
    if (a === 172 && b >= 16 && b <= 31) return true; // private
    if (a === 192 && b === 168) return true; // private
    if (a === 169 && b === 254) return true; // link-local (incl. cloud metadata, 169.254.169.254)
    if (a === 0) return true;
    if (a >= 224) return true; // multicast/reserved
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === "::1") return true; // loopback
    if (lower.startsWith("fe80:") || lower.startsWith("fe8") || lower.startsWith("fe9") || lower.startsWith("fea") || lower.startsWith("feb")) return true; // link-local
    if (lower.startsWith("fc") || lower.startsWith("fd")) return true; // unique local
    if (lower.startsWith("::ffff:")) return isBlockedIp(lower.slice(7)); // IPv4-mapped
    return false;
  }
  return true; // not a recognizable IP — be conservative
}

export async function assertUrlIsFetchable(rawUrl: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new SsrfBlockedError("Not a valid URL.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new SsrfBlockedError(`Protocol ${url.protocol} is not allowed.`);
  }
  if (url.username || url.password) {
    throw new SsrfBlockedError("URLs with embedded credentials are not allowed.");
  }
  if (url.hostname === "localhost" || url.hostname.endsWith(".localhost")) {
    throw new SsrfBlockedError("Requests to localhost are not allowed.");
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, ""); // URL wraps IPv6 literals in brackets
  let addresses: string[];
  try {
    const results = await dns.lookup(hostname, { all: true });
    addresses = results.map((r) => r.address);
  } catch {
    throw new SsrfBlockedError(`Could not resolve host "${hostname}".`);
  }
  if (addresses.length === 0 || addresses.some(isBlockedIp)) {
    throw new SsrfBlockedError(`"${hostname}" resolves to a blocked address range.`);
  }
  return url;
}

const USER_AGENT = "NigazhvuBot/1.0 (+https://nigazhvu.in/about#sources; permitted-feed-importer)";
const MAX_REDIRECTS = 3;

export interface FetchedFeed {
  status: number;
  body: string;
  etag: string | null;
  lastModified: string | null;
  notModified: boolean;
}

/**
 * Fetches a permitted feed URL politely: validates against SSRF on every
 * redirect hop (not just the initial URL), identifies itself, sends
 * conditional-GET headers when we have cached validators, and never
 * follows more than a few redirects.
 */
export async function fetchFeedPolitely(
  rawUrl: string,
  opts: { etag?: string | null; lastModified?: string | null; timeoutMs?: number } = {}
): Promise<FetchedFeed> {
  let currentUrl = rawUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const url = await assertUrlIsFetchable(currentUrl);
    const headers: Record<string, string> = { "User-Agent": USER_AGENT };
    if (opts.etag) headers["If-None-Match"] = opts.etag;
    if (opts.lastModified) headers["If-Modified-Since"] = opts.lastModified;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), opts.timeoutMs ?? 15_000);
    let res: Response;
    try {
      res = await fetch(url, { headers, redirect: "manual", signal: controller.signal });
    } finally {
      clearTimeout(timeout);
    }

    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      currentUrl = new URL(res.headers.get("location")!, url).toString();
      continue;
    }
    if (res.status === 304) {
      return { status: 304, body: "", etag: opts.etag ?? null, lastModified: opts.lastModified ?? null, notModified: true };
    }
    const body = await res.text();
    return {
      status: res.status,
      body,
      etag: res.headers.get("etag"),
      lastModified: res.headers.get("last-modified"),
      notModified: false,
    };
  }
  throw new SsrfBlockedError("Too many redirects.");
}
