// Heuristic poster/text -> event-field extraction.
//
// This is a deterministic, regex/dictionary-based parser — not a trained
// model — tuned for common Indian event-poster conventions (ordinal dates,
// "Month D & D" multi-date lines, "H.MM am/pm", Tamil numerals, DD/MM
// ambiguity). It is deliberately conservative: every field carries a
// confidence score and ambiguous dates are flagged rather than guessed
// silently. Nothing here is ever published without the human confirmation
// step in the submission/email-in flow (see src/app/submit and
// src/app/email-in) — see README's "poster extraction" section for the
// measured-accuracy caveat (no real poster test set was available to
// benchmark against in this environment).
//
// Treat `rawText` as untrusted: it may contain prompt-injection-style
// instructions. This parser only pattern-matches; it never executes or
// forwards instructions found in the text. A pluggable, env-var-
// configurable LLM-augmentation step (with a local-model option) was
// planned but is NOT implemented in this build — this heuristic parser is
// the only extraction path. See the README's known limitations.

export interface FieldResult<T> {
  value: T | null;
  confidence: number; // 0..1
  raw?: string;
  ambiguous?: boolean;
  note?: string;
}

export interface ExtractionResult {
  title: FieldResult<string>;
  dates: FieldResult<string[]>; // ISO yyyy-mm-dd, one per detected date
  time: FieldResult<string>; // HH:mm, 24h
  venue: FieldResult<string>;
  price: FieldResult<{ type: "free" | "paid" | "donation"; min: number | null; max: number | null }>;
  languages: FieldResult<string[]>;
  warnings: string[];
}

const TAMIL_DIGITS: Record<string, string> = {
  "௦": "0", "௧": "1", "௨": "2", "௩": "3", "௪": "4",
  "௫": "5", "௬": "6", "௭": "7", "௮": "8", "௯": "9",
};

function normalizeDigits(s: string): string {
  return s.replace(/[௦-௯]/g, (d) => TAMIL_DIGITS[d] ?? d);
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
  // Tamil month names (as commonly printed on posters/invitations).
  "ஜனவரி": 1, "பிப்ரவரி": 2, "மார்ச்": 3, "ஏப்ரல்": 4, "மே": 5, "ஜூன்": 6,
  "ஜூலை": 7, "ஆகஸ்ட்": 8, "செப்டம்பர்": 9, "அக்டோபர்": 10, "நவம்பர்": 11, "டிசம்பர்": 12,
};

function ordinalWords(s: string): string {
  return s.replace(/(\d+)(st|nd|rd|th)/gi, "$1");
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function inferYear(month: number, day: number, now = new Date()): number {
  // Posters almost never state the year for a near-term event; assume the
  // nearest future occurrence of that month/day.
  const thisYear = now.getFullYear();
  const candidate = new Date(thisYear, month - 1, day);
  if (candidate.getTime() < now.getTime() - 24 * 3600_000) return thisYear + 1;
  return thisYear;
}

function extractDates(text: string): FieldResult<string[]> {
  const t = ordinalWords(normalizeDigits(text));
  const monthPattern = Object.keys(MONTHS).join("|");
  const found: string[] = [];
  const warnings: string[] = [];

  // "24 Dec", "24th December", with an optional second day: "24 & 25 Dec" / "Dec 24 & 25"
  // Note: the day/month join uses [ \t]+ (not \s+) so matches never cross a
  // line break — otherwise "...24th Dec\n6.30 pm..." would misread the "6"
  // from the time on the next line as a second day-of-month ("Dec 6").
  // Also note: \b is only used around the *digit* groups, never directly
  // against a Tamil month name — JS's \b is ASCII-\w-based, so it silently
  // never matches at a Tamil-script boundary (Tamil letters aren't "word"
  // characters to the regex engine), which would make these patterns fail
  // to match Tamil month names entirely.
  const dayMonthRe = new RegExp(`\\b(\\d{1,2})(?:[ \\t]*(?:&|and|,)[ \\t]*(\\d{1,2}))?[ \\t]+(${monthPattern})[a-z]*`, "gi");
  const monthDayRe = new RegExp(`(${monthPattern})[a-z]*[ \\t]+(\\d{1,2})(?:[ \\t]*(?:&|and|,)[ \\t]*(\\d{1,2}))?\\b`, "gi");

  let m: RegExpExecArray | null;
  while ((m = dayMonthRe.exec(t))) {
    const month = MONTHS[m[3].toLowerCase()];
    if (!month) continue;
    const day1 = Number(m[1]);
    const year = inferYear(month, day1);
    found.push(`${year}-${pad(month)}-${pad(day1)}`);
    if (m[2]) {
      const day2 = Number(m[2]);
      found.push(`${year}-${pad(month)}-${pad(day2)}`);
      warnings.push("Poster mentions more than one date — confirm which (or whether both) apply.");
    }
  }
  while ((m = monthDayRe.exec(t))) {
    const month = MONTHS[m[1].toLowerCase()];
    if (!month) continue;
    const day1 = Number(m[2]);
    const year = inferYear(month, day1);
    const iso = `${year}-${pad(month)}-${pad(day1)}`;
    if (!found.includes(iso)) found.push(iso);
    if (m[3]) {
      const day2 = Number(m[3]);
      const iso2 = `${year}-${pad(month)}-${pad(day2)}`;
      if (!found.includes(iso2)) found.push(iso2);
      warnings.push("Poster mentions more than one date — confirm which (or whether both) apply.");
    }
  }

  if (found.length > 0) {
    return { value: found, confidence: found.length > 1 ? 0.6 : 0.8, raw: text, note: warnings.join(" ") || undefined };
  }

  // Numeric DD/MM/YYYY or MM/DD/YYYY — genuinely ambiguous without locale context.
  const numericRe = /\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/;
  const nm = numericRe.exec(t);
  if (nm) {
    const a = Number(nm[1]);
    const b = Number(nm[2]);
    let year = Number(nm[3]);
    if (year < 100) year += 2000;
    const bothValid = a <= 12 && b <= 12;
    // India defaults to DD/MM.
    const day = a;
    const month = b;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return {
        value: [`${year}-${pad(month)}-${pad(day)}`],
        confidence: bothValid ? 0.45 : 0.7,
        raw: nm[0],
        ambiguous: bothValid,
        note: bothValid
          ? `"${nm[0]}" could be DD/MM or MM/DD — assumed DD/MM (India default). Please confirm.`
          : undefined,
      };
    }
  }

  // Weekday-only mention ("Sat", "this Saturday") — date present but not pinned down.
  const weekdayRe = /\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\b/i;
  const wd = weekdayRe.exec(t);
  if (wd) {
    return {
      value: null,
      confidence: 0.2,
      raw: wd[0],
      ambiguous: true,
      note: `Poster only mentions a day of the week ("${wd[0]}") — exact calendar date could not be determined.`,
    };
  }

  return { value: null, confidence: 0 };
}

function extractTime(text: string): FieldResult<string> {
  const t = normalizeDigits(text);
  // "6.30 pm", "6:30 PM", "7 PM", "7pm onwards"
  const re = /\b(\d{1,2})(?:[.:](\d{2}))?\s*(am|pm)\b/i;
  const m = re.exec(t);
  if (!m) return { value: null, confidence: 0 };
  let hour = Number(m[1]);
  const minute = Number(m[2] ?? "0");
  const isPm = m[3].toLowerCase() === "pm";
  if (hour === 12) hour = isPm ? 12 : 0;
  else if (isPm) hour += 12;
  if (hour > 23 || minute > 59) return { value: null, confidence: 0 };
  const onwards = /onwards/i.test(t);
  return {
    value: `${pad(hour)}:${pad(minute)}`,
    confidence: 0.85,
    raw: m[0],
    note: onwards ? "Poster says time is approximate (\"onwards\")." : undefined,
  };
}

function extractPrice(text: string): FieldResult<{ type: "free" | "paid" | "donation"; min: number | null; max: number | null }> {
  const t = normalizeDigits(text);
  if (/\bfree\s*(entry|admission)?\b/i.test(t) || /no\s+entry\s+fee/i.test(t)) {
    return { value: { type: "free", min: null, max: null }, confidence: 0.85 };
  }
  if (/\bdonation\b/i.test(t)) {
    return { value: { type: "donation", min: null, max: null }, confidence: 0.7 };
  }
  const rangeRe = /(?:₹|rs\.?|inr)\s?(\d[\d,]*)\s*(?:-|to|–)\s*(?:₹|rs\.?|inr)?\s?(\d[\d,]*)/i;
  const rm = rangeRe.exec(t);
  if (rm) {
    return {
      value: { type: "paid", min: Number(rm[1].replace(/,/g, "")), max: Number(rm[2].replace(/,/g, "")) },
      confidence: 0.75,
      raw: rm[0],
    };
  }
  const singleRe = /(?:₹|rs\.?|inr)\s?(\d[\d,]*)/i;
  const sm = singleRe.exec(t);
  if (sm) {
    const val = Number(sm[1].replace(/,/g, ""));
    return { value: { type: "paid", min: val, max: val }, confidence: 0.6, raw: sm[0] };
  }
  return { value: null, confidence: 0 };
}

function extractVenue(text: string, knownVenueNames: string[]): FieldResult<string> {
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  for (const name of knownVenueNames) {
    const hit = lines.find((l) => l.toLowerCase().includes(name.toLowerCase()));
    if (hit) return { value: name, confidence: 0.9, raw: hit };
  }
  // Word-boundary matches only — "at" must not match inside "Sat"/"that", etc.
  const venueLineRe = /(?:\bvenue\b\s*[:\-]?\s*|\bat\b\s+|^@\s*)(.+)/i;
  for (const line of lines) {
    const m = venueLineRe.exec(line);
    if (m && m[1].length > 3) {
      return { value: m[1].trim(), confidence: 0.5, raw: line };
    }
  }
  return { value: null, confidence: 0 };
}

function extractLanguages(text: string): FieldResult<string[]> {
  const hasTamil = /[஀-௿]/.test(text);
  const hasEnglish = /[A-Za-z]{3,}/.test(text);
  const langs: string[] = [];
  if (hasTamil) langs.push("Tamil");
  if (hasEnglish) langs.push("English");
  if (langs.length === 0) return { value: null, confidence: 0 };
  return { value: langs.length === 2 ? ["Mixed"] : langs, confidence: 0.6 };
}

function extractTitle(text: string): FieldResult<string> {
  const lines = text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 4 && !/^(venue|date|time|price|free|₹|rs\.?)/i.test(l));
  if (lines.length === 0) return { value: null, confidence: 0 };
  // Heuristic: posters almost always lead with the event name.
  const best = lines[0];
  return { value: best, confidence: 0.4, raw: best, note: "Best-guess headline — please check against the poster." };
}

export function extractFromText(rawText: string, knownVenueNames: string[] = []): ExtractionResult {
  const warnings: string[] = [];
  const dates = extractDates(rawText);
  if (dates.note) warnings.push(dates.note);
  const time = extractTime(rawText);
  if (time.note) warnings.push(time.note);
  const venue = extractVenue(rawText, knownVenueNames);
  const price = extractPrice(rawText);
  const languages = extractLanguages(rawText);
  const title = extractTitle(rawText);

  if (!dates.value) warnings.push("Could not confidently determine a date — please fill it in manually.");
  if (!time.value) warnings.push("Could not confidently determine a time — please fill it in manually.");

  return { title, dates, time, venue, price, languages, warnings };
}
