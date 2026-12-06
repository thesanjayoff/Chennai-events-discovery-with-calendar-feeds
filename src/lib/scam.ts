// Heuristic risk checks for organizer-supplied ticket/payment links.
// Deliberately conservative and explainable — false positives just mean an
// extra click-through warning, never a silent block, since we have no
// authority to verify a legitimate organizer's own domain.

const URL_SHORTENERS = new Set([
  "bit.ly", "tinyurl.com", "t.co", "is.gd", "cutt.ly", "rebrand.ly", "ow.ly",
  "buff.ly", "shorturl.at", "tiny.cc", "rb.gy", "lnkd.in", "s.id",
]);

// Brands whose names show up in event-payment phishing; a domain that
// contains one of these words but isn't the real, well-known domain for it
// is a classic lookalike pattern (e.g. "bookmyshow-tickets.xyz").
const LOOKALIKE_BRANDS: { brand: string; realDomains: string[] }[] = [
  { brand: "bookmyshow", realDomains: ["bookmyshow.com"] },
  { brand: "paytm", realDomains: ["paytm.com", "paytminsider.com"] },
  { brand: "razorpay", realDomains: ["razorpay.com"] },
  { brand: "phonepe", realDomains: ["phonepe.com"] },
  { brand: "gpay", realDomains: ["pay.google.com"] },
  { brand: "instamojo", realDomains: ["instamojo.com"] },
  { brand: "townscript", realDomains: ["townscript.com"] },
];

export interface UrlRisk {
  risky: boolean;
  reasons: string[];
}

export function assessTicketUrlRisk(rawUrl: string | null): UrlRisk {
  if (!rawUrl) return { risky: false, reasons: [] };
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { risky: true, reasons: ["Not a valid URL."] };
  }

  const host = url.hostname.toLowerCase();
  const reasons: string[] = [];

  if (URL_SHORTENERS.has(host)) {
    reasons.push("This is a link-shortener URL, so the real destination is hidden.");
  }

  for (const { brand, realDomains } of LOOKALIKE_BRANDS) {
    if (host.includes(brand) && !realDomains.some((d) => host === d || host.endsWith(`.${d}`))) {
      reasons.push(`This domain mentions "${brand}" but isn't ${realDomains[0]} — a common scam pattern.`);
    }
  }

  if (url.protocol !== "https:") {
    reasons.push("This link isn't served over HTTPS.");
  }

  return { risky: reasons.length > 0, reasons };
}
