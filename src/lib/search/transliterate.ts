// Lightweight Tamil <-> English search support.
//
// Two layers:
//  1. A rough Tamil-script -> Latin romanizer (ISO-15919-ish, simplified) so
//     named entities typed in Tamil still share trigrams with an
//     English/Tanglish spelling of the same word.
//  2. A curated synonym dictionary for the domain terms that don't
//     romanize predictably ("kutcheri" vs "கச்சேரி", "workshop" vs "bootcamp").
//     This is what makes exact-match queries like "kutcheri" actually find
//     Tamil-titled events, which general transliteration alone won't do.

const VOWELS: Record<string, string> = {
  "அ": "a", "ஆ": "aa", "இ": "i", "ஈ": "ii", "உ": "u", "ஊ": "uu",
  "எ": "e", "ஏ": "ee", "ஐ": "ai", "ஒ": "o", "ஓ": "oo", "ஔ": "au",
};
const VOWEL_SIGNS: Record<string, string> = {
  "ா": "aa", "ி": "i", "ீ": "ii", "ு": "u", "ூ": "uu",
  "ெ": "e", "ே": "ee", "ை": "ai", "ொ": "o", "ோ": "oo", "ௌ": "au",
};
const CONSONANTS: Record<string, string> = {
  "க": "k", "ங": "ng", "ச": "ch", "ஞ": "nj", "ட": "t", "ண": "n",
  "த": "th", "ந": "n", "ப": "p", "ம": "m", "ய": "y", "ர": "r",
  "ல": "l", "வ": "v", "ழ": "zh", "ள": "l", "ற": "r", "ன": "n",
  "ஜ": "j", "ஷ": "sh", "ஸ": "s", "ஹ": "h", "க்ஷ": "ksh",
};
const PULLI = "்"; // virama / dead-consonant marker

/** Rough romanization: good enough to boost trigram recall, not for display. */
export function romanizeTamil(input: string): string {
  if (!input) return "";
  let out = "";
  const chars = Array.from(input);
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    const next = chars[i + 1];
    if (VOWELS[c]) {
      out += VOWELS[c];
    } else if (CONSONANTS[c]) {
      if (next === PULLI) {
        out += CONSONANTS[c];
        i++; // skip pulli, consonant has no inherent vowel
      } else if (next && VOWEL_SIGNS[next]) {
        out += CONSONANTS[c] + VOWEL_SIGNS[next];
        i++;
      } else {
        out += CONSONANTS[c] + "a"; // inherent 'a'
      }
    } else if (/\s/.test(c)) {
      out += " ";
    } else if (/[0-9A-Za-z]/.test(c)) {
      out += c;
    }
    // punctuation and unhandled marks are dropped
  }
  return out.replace(/\s+/g, " ").trim();
}

/** Each inner array is a set of interchangeable spellings/terms (case-insensitive). */
export const SYNONYM_GROUPS: string[][] = [
  ["concert", "kutcheri", "கச்சேரி", "கான கச்சேரி"],
  ["workshop", "bootcamp", "பட்டறை"],
  ["dance", "natyam", "நடனம்", "bharatanatyam", "பரதநாட்டியம்"],
  ["talk", "lecture", "உரை", "பேருரை"],
  ["festival", "fest", "விழா", "திருவிழா"],
  ["meetup", "meet up", "கூட்டம்"],
  ["exhibition", "showcase", "கலைக்காட்சி"],
  ["screening", "movie", "film", "திரைப்படம்", "படக்காட்சி"],
  ["hackathon", "hack day", "ஹேக்கத்தான்"],
  ["music", "இசை", "sangeetham", "சங்கீதம்"],
  ["theatre", "theater", "drama", "நாடகம்"],
  ["free", "no cost", "இலவசம்"],
  ["kids", "children", "குழந்தைகள்"],
  ["market", "fair", "சந்தை"],
  ["poetry", "கவிதை"],
  ["book", "books", "literature", "புத்தகம்", "இலக்கியம்"],
  ["run", "marathon", "ஓட்டம்"],
  ["yoga", "யோகா"],
];

function normalize(s: string): string {
  return s.toLowerCase().trim();
}

const SYNONYM_INDEX: Map<string, Set<string>> = new Map();
for (const group of SYNONYM_GROUPS) {
  const normalized = group.map(normalize);
  for (const term of normalized) {
    const bucket = SYNONYM_INDEX.get(term) ?? new Set<string>();
    normalized.forEach((t) => bucket.add(t));
    SYNONYM_INDEX.set(term, bucket);
  }
}

/** Finds every synonym-group term appearing in `text` (substring match) and returns the union of all their equivalents. */
export function expandSynonyms(text: string): string[] {
  const lower = normalize(text);
  const extras = new Set<string>();
  for (const [term, equivalents] of SYNONYM_INDEX) {
    if (lower.includes(term)) {
      equivalents.forEach((e) => extras.add(e));
    }
  }
  return Array.from(extras);
}

export interface SearchableFields {
  title_en?: string | null;
  title_ta?: string | null;
  description_en?: string | null;
  description_ta?: string | null;
  venue_en?: string | null;
  venue_ta?: string | null;
  organizer_en?: string | null;
  neighbourhood_en?: string | null;
  neighbourhood_ta?: string | null;
  tags?: string[];
  art_form?: string | null;
}

/** Builds the indexed text blob for one event: original text + romanized Tamil + synonym expansions. */
export function buildSearchBody(fields: SearchableFields): string {
  const parts: string[] = [];
  const push = (v: string | null | undefined) => {
    if (v) parts.push(v);
  };
  push(fields.title_en);
  push(fields.title_ta);
  push(fields.description_en?.slice(0, 500));
  push(fields.description_ta?.slice(0, 500));
  push(fields.venue_en);
  push(fields.venue_ta);
  push(fields.organizer_en);
  push(fields.neighbourhood_en);
  push(fields.neighbourhood_ta);
  push(fields.art_form);
  (fields.tags ?? []).forEach((t) => parts.push(t));

  const tamilText = [fields.title_ta, fields.description_ta, fields.venue_ta, fields.neighbourhood_ta]
    .filter(Boolean)
    .join(" ");
  if (tamilText) parts.push(romanizeTamil(tamilText));

  const combined = parts.join(" ");
  const synonymExtras = expandSynonyms(combined);
  parts.push(...synonymExtras);

  return parts.join(" ").toLowerCase();
}

/** Expands a user's raw query string with synonyms before it's matched against the trigram index. */
export function expandQuery(query: string): string[] {
  const base = query.trim();
  if (!base) return [];
  const terms = new Set<string>([base]);
  expandSynonyms(base).forEach((t) => terms.add(t));
  return Array.from(terms);
}
