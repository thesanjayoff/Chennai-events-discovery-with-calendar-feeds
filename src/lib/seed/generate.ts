import { NEIGHBOURHOODS, CATEGORIES, VENUES, ORGANIZERS } from "./reference-data";

// Deterministic PRNG so `npm run seed` produces the same demo catalogue every time.
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(20261206);
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
const pickMany = <T,>(arr: readonly T[], n: number): T[] => {
  const copy = [...arr];
  const out: T[] = [];
  for (let i = 0; i < n && copy.length; i++) {
    out.push(copy.splice(Math.floor(rng() * copy.length), 1)[0]);
  }
  return out;
};
const int = (min: number, max: number) => Math.floor(rng() * (max - min + 1)) + min;

export interface GeneratedEvent {
  title_en: string;
  title_ta: string;
  description_en: string;
  description_ta: string;
  categorySlug: string;
  subcategorySlug?: string;
  art_form?: string;
  tags: string[];
  venueKey: string;
  organizerKey: string;
  startOffsetDays: number; // days from seed run date
  startHour: number;
  startMinute: number;
  durationHours: number;
  all_day?: boolean;
  recurrence_rule?: string;
  price_type: "free" | "paid" | "donation";
  price_min?: number;
  price_max?: number;
  ticket_url?: string;
  languages: string[];
  age_suitability: string;
  accessibility: Record<string, boolean | string>;
  online?: boolean;
  status?: string;
  confidence: number;
  verification_state: string;
  moderation_status: string;
  source_type: "organizer" | "curator" | "feed" | "email" | "manual" | "demo";
  weather_dependent?: boolean;
  seasonSlug?: string;
}

const CARNATIC_ARTISTS = [
  ["Ranjani", "Gayathri"], ["Sikkil Gurucharan"], ["Sudha Raghunathan"], ["Aruna Sairam"],
  ["TM Krishna"], ["Vijay Siva"], ["Sanjay Subrahmanyan"], ["Priya Sisters"], ["Nithyashree Mahadevan"],
];
const BAND_NAMES = ["The Casteless Collective", "Skrat", "Parvaaz (touring)", "Thaikkudam Bridge (touring)", "Chennai Blues Collective", "The Local Train (touring)"];
const DANCE_THEMES_EN = ["Krishna Leela", "Navarasa", "Devi Stuthi", "Ramayana Chitra", "Thillana Sandhya", "Margam"];
const DANCE_THEMES_TA = ["கிருஷ்ண லீலா", "நவரசம்", "தேவி ஸ்துதி", "ராமாயண சித்ரா", "தில்லானா சந்தியா", "மார்கம்"];
const PLAY_NAMES_EN = ["Evam Indrajit", "Komagata Maru", "The Blue Mug", "Katha Collage", "Antigone Redux", "Nira Dosham"];
const TECH_TOPICS = ["Rust for backend engineers", "Scaling Postgres at 10x", "LLM evals that don't lie", "Accessible React patterns", "On-device ML on Android", "Kubernetes on a budget", "Design systems that survive contact with product"];
const WORKSHOP_TOPICS_EN = ["Pottery for beginners", "Watercolour sketching", "Terrarium building", "Sourdough baking", "Intro to Carnatic rhythm (konnakol)", "Mobile photography", "Kolam design", "Beginner's veena"];
const WORKSHOP_TOPICS_TA = ["தொடக்க பானை வேலை", "நீர்வண்ணம் ஓவியம்", "டெரேரியம் தயாரிப்பு", "சூர்தோ ரொட்டி", "கொன்னக்கோல் அறிமுகம்", "மொபைல் புகைப்படம்", "கோலம் வரைதல்", "தொடக்க வீணை"];
const TALK_TOPICS = ["Chennai's lost waterways", "Writing for the web in 2027", "Caste and the Carnatic stage", "A history of Madras cinema", "Urban heat and the Chennai monsoon", "Tamil typography in the digital age"];
const FILM_TITLES = ["a Tamil new-wave retrospective", "a restored classic", "a documentary premiere", "a short-film anthology", "an indie feature (post-screening Q&A)"];
const BOOK_EVENTS = ["a Tamil poetry reading", "a book launch and signing", "a translators' panel", "a graphic novel showcase", "a children's storytelling hour"];
const FEST_NAMES_EN = ["Mylapore Festival", "Chennai Sangamam", "Besant Nagar Beach Festival", "T. Nagar Shopping Festival", "Egmore Heritage Walk Fest"];
const FEST_NAMES_TA = ["மயிலாப்பூர் விழா", "சென்னை சங்கமம்", "பெசன்ட் நகர் கடற்கரை விழா", "தி நகர் கொள்முதல் விழா", "எழும்பூர் பாரம்பரிய நடைப் பயணம்"];
const SPORTS_EN = ["5K community run", "Open badminton tournament", "Yoga at the beach", "Amateur cricket league final", "Chess open"];
const KIDS_EN = ["puppet show", "science carnival", "storytelling and craft morning", "kids' coding taster", "Carnatic music for toddlers"];
const COMMUNITY_EN = ["beach clean-up", "tree-planting drive", "blood donation camp", "skill-sharing swap meet", "senior citizens' tech-help desk"];
const COLLEGE_FEST_NAMES = ["Saarang (IIT Madras)", "Mille (SSN College)", "Krithika Tech Fest", "Kurukshetra (CEG)", "Zenith Cultural Fest"];
const HACKATHON_NAMES = ["Chennai Civic Hack", "HackChennai Open", "Build for Bharat — Chennai edition", "Transit Data Hack"];

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

export function generateDemoEvents(): GeneratedEvent[] {
  const events: GeneratedEvent[] = [];
  const venueKeys = VENUES.map((v) => v.key);
  const organizerKeys = ORGANIZERS.filter((o) => o.key !== "unverified-newbie-promo").map((o) => o.key);

  function addEvent(e: GeneratedEvent) {
    events.push(e);
  }

  // --- Carnatic kutcheris (music/carnatic), weighted toward Margazhi season (Dec 1 - Jan 31) ---
  for (let i = 0; i < 45; i++) {
    const artist = pick(CARNATIC_ARTISTS).join(" & ");
    const venue = pick(VENUES.filter((v) => ["music-academy", "narada-gana-sabha", "sabha-krishna-gana", "sir-mutha-hall"].includes(v.key)).map((v) => v.key));
    const inMargazhi = rng() < 0.6;
    const dayOffset = inMargazhi ? int(-2, 56) : int(-10, 150);
    addEvent({
      title_en: `${artist} — Carnatic Vocal Kutcheri`,
      title_ta: `${artist} — கர்நாடக இசைக் கச்சேரி`,
      description_en: `An evening of Carnatic vocal music by ${artist}, presented as part of the sabha's concert season. Accompanists on violin and mridangam to be announced closer to the date.`,
      description_ta: `${artist} அவர்களின் கர்நாடக இசைக் கச்சேரி. மேளம், மிருதங்கம் துணை இசைக்கலைஞர்கள் பின்னர் அறிவிக்கப்படும்.`,
      categorySlug: "music",
      subcategorySlug: "carnatic",
      art_form: "Carnatic vocal",
      tags: ["kutcheri", "carnatic", "margazhi", "sabha"],
      venueKey: venue,
      organizerKey: pick(["madras-kutcheri-trust", "margazhi-sabha-federation"]),
      startOffsetDays: dayOffset,
      startHour: pick([6, 7, 17, 18]),
      startMinute: pick([0, 30]),
      durationHours: 2,
      price_type: pick(["paid", "paid", "free"]),
      price_min: 150,
      price_max: 1200,
      ticket_url: "https://example-tickets.nigazhvu.in/kutcheri",
      languages: ["Tamil"],
      age_suitability: "all_ages",
      accessibility: { wheelchair: true, seating: true },
      confidence: 1,
      verification_state: "organizer_confirmed",
      moderation_status: "approved",
      source_type: "organizer",
      seasonSlug: inMargazhi ? "margazhi" : undefined,
    });
  }

  // --- Indie / rock gigs ---
  for (let i = 0; i < 18; i++) {
    const band = pick(BAND_NAMES);
    addEvent({
      title_en: `${band} live in Chennai`,
      title_ta: `${band} நேரடி இசை நிகழ்ச்சி`,
      description_en: `${band} performs live. Doors open 30 minutes before the listed time; entry with valid ID.`,
      description_ta: `${band} நேரடி இசை நிகழ்ச்சி. நேரத்திற்கு 30 நிமிடங்கள் முன் வாயில்கள் திறக்கப்படும்.`,
      categorySlug: "music",
      subcategorySlug: "indie-rock",
      art_form: "Indie / rock",
      tags: ["gig", "live-music", "indie"],
      venueKey: pick(["amethyst", "unwind-centre", "phoenix-marketcity"]),
      organizerKey: "chennai-indie-collective",
      startOffsetDays: int(-5, 120),
      startHour: 19,
      startMinute: pick([0, 30]),
      durationHours: 3,
      price_type: "paid",
      price_min: 499,
      price_max: 1999,
      ticket_url: "https://example-tickets.nigazhvu.in/gig",
      languages: ["English", "Mixed"],
      age_suitability: pick(["all_ages", "18_plus"]),
      accessibility: { wheelchair: false, seating: false },
      confidence: 1,
      verification_state: "organizer_confirmed",
      moderation_status: "approved",
      source_type: "organizer",
    });
  }

  // --- Bharatanatyam / dance ---
  for (let i = 0; i < 24; i++) {
    const idx = int(0, DANCE_THEMES_EN.length - 1);
    addEvent({
      title_en: `Bharatanatyam recital: ${DANCE_THEMES_EN[idx]}`,
      title_ta: `பரதநாட்டிய அரங்கேற்றம்: ${DANCE_THEMES_TA[idx]}`,
      description_en: `A solo Bharatanatyam margam themed around ${DANCE_THEMES_EN[idx]}, with live orchestra.`,
      description_ta: `${DANCE_THEMES_TA[idx]} கருப்பொருளில் தனி பரதநாட்டிய மார்கம், நேரடி இசையுடன்.`,
      categorySlug: "dance",
      subcategorySlug: "bharatanatyam",
      art_form: "Bharatanatyam",
      tags: ["dance", "bharatanatyam", "margazhi"],
      venueKey: pick(["kalakshetra", "narada-gana-sabha", "sabha-krishna-gana"]),
      organizerKey: "natyarpana-dance-co",
      startOffsetDays: int(-10, 140),
      startHour: pick([17, 18]),
      startMinute: 0,
      durationHours: 2,
      price_type: pick(["paid", "donation"]),
      price_min: 100,
      price_max: 500,
      languages: ["Tamil", "English"],
      age_suitability: "all_ages",
      accessibility: { wheelchair: true, seating: true },
      confidence: 1,
      verification_state: "organizer_confirmed",
      moderation_status: "approved",
      source_type: pick(["organizer", "organizer", "curator"]),
    });
  }

  // --- Theatre ---
  for (let i = 0; i < 16; i++) {
    const play = pick(PLAY_NAMES_EN);
    addEvent({
      title_en: `${play} — a play by The Madras Players`,
      title_ta: `${play} — தி மதராஸ் பிளேயர்ஸ் நாடகம்`,
      description_en: `An English-language stage production of "${play}". Running time approx. 2 hours including interval.`,
      description_ta: `"${play}" ஆங்கில நாடக அரங்கேற்றம். இடைவேளை உட்பட சுமார் 2 மணி நேரம்.`,
      categorySlug: "theatre",
      art_form: "Theatre",
      tags: ["theatre", "english-play"],
      venueKey: pick(["sir-mutha-hall", "narada-gana-sabha", "woodlands-theatre"]),
      organizerKey: "madras-players",
      startOffsetDays: int(-5, 100),
      startHour: 19,
      startMinute: 0,
      durationHours: 2,
      price_type: "paid",
      price_min: 300,
      price_max: 800,
      ticket_url: "https://example-tickets.nigazhvu.in/play",
      languages: ["English"],
      age_suitability: "13_plus",
      accessibility: { wheelchair: true },
      confidence: 1,
      verification_state: "organizer_confirmed",
      moderation_status: "approved",
      source_type: "organizer",
    });
  }

  // --- Talks & lectures ---
  for (let i = 0; i < 20; i++) {
    const topic = pick(TALK_TOPICS);
    addEvent({
      title_en: topic,
      title_ta: `${topic} (உரை)`,
      description_en: `A public talk on "${topic}", followed by Q&A.`,
      description_ta: `"${topic}" பற்றிய பொது உரை, கேள்வி பதில் அமர்வுடன்.`,
      categorySlug: "talks-lectures",
      tags: ["talk", "lecture"],
      venueKey: pick(["goethe-institut", "british-council", "the-hindu-park", "iit-madras"]),
      organizerKey: pick(["chennai-reads", "egmore-art-collective", "chennai-tech-guild"]),
      startOffsetDays: int(-5, 90),
      startHour: 18,
      startMinute: 30,
      durationHours: 1,
      price_type: "free",
      languages: ["English"],
      age_suitability: "all_ages",
      accessibility: { wheelchair: true },
      confidence: 1,
      verification_state: "confirmed",
      moderation_status: "approved",
      source_type: "organizer",
    });
  }

  // --- Workshops ---
  for (let i = 0; i < 22; i++) {
    const idx = int(0, WORKSHOP_TOPICS_EN.length - 1);
    addEvent({
      title_en: `Workshop: ${WORKSHOP_TOPICS_EN[idx]}`,
      title_ta: `பட்டறை: ${WORKSHOP_TOPICS_TA[idx]}`,
      description_en: `A hands-on workshop on ${WORKSHOP_TOPICS_EN[idx]}. Materials included; limited seats.`,
      description_ta: `${WORKSHOP_TOPICS_TA[idx]} பற்றிய செயல்முறை பட்டறை. பொருட்கள் வழங்கப்படும்; இடங்கள் குறைவு.`,
      categorySlug: "workshops",
      tags: ["workshop", "hands-on"],
      venueKey: pick(["amethyst", "egmore-art-collective".length ? "the-hindu-park" : "amethyst", "semmozhi-poonga"]),
      organizerKey: "egmore-art-collective",
      startOffsetDays: int(-5, 110),
      startHour: pick([10, 11, 16]),
      startMinute: 0,
      durationHours: 3,
      price_type: "paid",
      price_min: 499,
      price_max: 1500,
      ticket_url: "https://example-tickets.nigazhvu.in/workshop",
      languages: ["English", "Tamil"],
      age_suitability: "all_ages",
      accessibility: {},
      confidence: 1,
      verification_state: "confirmed",
      moderation_status: "approved",
      source_type: "organizer",
    });
  }

  // --- Tech meetups / conferences ---
  for (let i = 0; i < 20; i++) {
    const topic = pick(TECH_TOPICS);
    const isConf = rng() < 0.25;
    addEvent({
      title_en: isConf ? `Chennai Tech Conclave: ${topic}` : `Meetup: ${topic}`,
      title_ta: `தொழில்நுட்பக் கூட்டம்: ${topic}`,
      description_en: `${isConf ? "A half-day conclave" : "A casual meetup"} covering "${topic}". Open to all skill levels; networking after.`,
      description_ta: `"${topic}" பற்றிய தொழில்நுட்பக் கூட்டம். அனைவருக்கும் திறந்தது.`,
      categorySlug: "tech",
      subcategorySlug: isConf ? "conference" : "meetup",
      tags: ["tech", "meetup", isConf ? "conference" : "community"],
      venueKey: pick(["omr-tidel-park", "iit-madras", "anna-university"]),
      organizerKey: pick(["chennai-tech-guild", "cs-student-council-iitm"]),
      startOffsetDays: int(-5, 90),
      startHour: isConf ? 9 : 18,
      startMinute: 30,
      durationHours: isConf ? 6 : 2,
      price_type: isConf ? "paid" : "free",
      price_min: isConf ? 999 : undefined,
      price_max: isConf ? 2999 : undefined,
      languages: ["English"],
      age_suitability: "all_ages",
      accessibility: { wheelchair: true },
      confidence: 1,
      verification_state: "confirmed",
      moderation_status: "approved",
      source_type: "organizer",
    });
  }

  // --- Art exhibitions ---
  for (let i = 0; i < 14; i++) {
    addEvent({
      title_en: `Group art exhibition #${i + 1}`,
      title_ta: `குழு கலைக்காட்சி #${i + 1}`,
      description_en: `A group exhibition of paintings, photography and mixed media by Chennai-based artists. Open through the week, closing reception on the last day.`,
      description_ta: `சென்னை கலைஞர்களின் ஓவியம், புகைப்படம் மற்றும் கலப்பு ஊடக குழு கலைக்காட்சி.`,
      categorySlug: "art-exhibitions",
      tags: ["art", "exhibition"],
      venueKey: pick(["dakshinachitra", "the-hindu-park", "egmore-art-collective".length ? "british-council" : "british-council"]),
      organizerKey: "egmore-art-collective",
      startOffsetDays: int(-5, 100),
      startHour: 11,
      startMinute: 0,
      durationHours: 8,
      all_day: true,
      price_type: "free",
      languages: ["English", "Tamil"],
      age_suitability: "all_ages",
      accessibility: { wheelchair: true },
      confidence: 1,
      verification_state: "confirmed",
      moderation_status: "approved",
      source_type: "curator",
    });
  }

  // --- Film screenings ---
  for (let i = 0; i < 14; i++) {
    const kind = pick(FILM_TITLES);
    addEvent({
      title_en: `Film night: ${kind}`,
      title_ta: `திரைப்பட இரவு: ${kind}`,
      description_en: `An evening screening — ${kind} — organised by the ECR Film Society.`,
      description_ta: `ஈசிஆர் திரைப்பட சங்கம் நடத்தும் திரைப்பட காட்சி.`,
      categorySlug: "film-screenings",
      tags: ["film", "screening"],
      venueKey: pick(["sathyam-cinemas", "goethe-institut"]),
      organizerKey: "ecr-film-society",
      startOffsetDays: int(-5, 100),
      startHour: 19,
      startMinute: 0,
      durationHours: 2,
      price_type: pick(["paid", "donation"]),
      price_min: 150,
      price_max: 350,
      languages: ["Tamil", "English", "Mixed"],
      age_suitability: pick(["all_ages", "13_plus"]),
      accessibility: { wheelchair: true, hearing_support: true },
      confidence: 1,
      verification_state: "confirmed",
      moderation_status: "approved",
      source_type: "organizer",
    });
  }

  // --- Literature & books ---
  for (let i = 0; i < 12; i++) {
    const kind = pick(BOOK_EVENTS);
    addEvent({
      title_en: `Chennai Reads presents: ${kind}`,
      title_ta: `சென்னை ரீட்ஸ்: ${kind}`,
      description_en: `Join us for ${kind}, open to all; light refreshments served.`,
      description_ta: `${kind} — அனைவருக்கும் திறந்தது.`,
      categorySlug: "literature-books",
      tags: ["books", "literature"],
      venueKey: pick(["british-council", "amethyst"]),
      organizerKey: "chennai-reads",
      startOffsetDays: int(-5, 90),
      startHour: 18,
      startMinute: 0,
      durationHours: 2,
      price_type: "free",
      languages: ["Tamil", "English"],
      age_suitability: "all_ages",
      accessibility: {},
      confidence: 1,
      verification_state: "confirmed",
      moderation_status: "approved",
      source_type: "organizer",
    });
  }

  // --- Festivals & fairs ---
  for (let i = 0; i < 10; i++) {
    const idx = int(0, FEST_NAMES_EN.length - 1);
    addEvent({
      title_en: FEST_NAMES_EN[idx],
      title_ta: FEST_NAMES_TA[idx],
      description_en: `${FEST_NAMES_EN[idx]} brings music, food stalls, crafts and heritage walks to the neighbourhood over several days.`,
      description_ta: `${FEST_NAMES_TA[idx]} பல நாட்கள் இசை, உணவு, கைவினைப் பொருட்கள் மற்றும் பாரம்பரிய நடைப் பயணங்களுடன்.`,
      categorySlug: "festivals-fairs",
      tags: ["festival", "fair"],
      venueKey: pick(["marina-lighthouse", "besant-nagar-beach", "voc-ground"]),
      organizerKey: pick(["madras-kutcheri-trust", "chennai-volunteers-network"]),
      startOffsetDays: int(-5, 130),
      startHour: 16,
      startMinute: 0,
      durationHours: 5,
      price_type: "free",
      languages: ["Tamil", "English"],
      age_suitability: "all_ages",
      accessibility: { wheelchair: true },
      confidence: 1,
      verification_state: "confirmed",
      moderation_status: "approved",
      source_type: "organizer",
    });
  }

  // --- Sports & fitness ---
  for (let i = 0; i < 14; i++) {
    addEvent({
      title_en: pick(SPORTS_EN),
      title_ta: `${pick(SPORTS_EN)} (தமிழில்)`,
      description_en: `${pick(SPORTS_EN)} open to all fitness levels. Bring your own equipment unless noted.`,
      description_ta: `அனைவருக்கும் திறந்த விளையாட்டு நிகழ்வு.`,
      categorySlug: "sports-fitness",
      tags: ["sports", "fitness"],
      venueKey: pick(["besant-nagar-beach", "porur-clubhouse", "voc-ground"]),
      organizerKey: "velachery-runners-club",
      startOffsetDays: int(-5, 90),
      startHour: 6,
      startMinute: 0,
      durationHours: 2,
      price_type: pick(["free", "paid"]),
      price_min: 200,
      price_max: 500,
      languages: ["English", "Tamil"],
      age_suitability: "all_ages",
      accessibility: {},
      confidence: 1,
      verification_state: "confirmed",
      moderation_status: "approved",
      source_type: "organizer",
      weather_dependent: true,
    });
  }

  // --- Kids & family ---
  for (let i = 0; i < 14; i++) {
    const kind = pick(KIDS_EN);
    addEvent({
      title_en: `Kids' morning: ${kind}`,
      title_ta: `குழந்தைகள் காலை: ${kind}`,
      description_en: `A family-friendly ${kind}, suitable for ages 3-12. Parents welcome to stay.`,
      description_ta: `3-12 வயது குழந்தைகளுக்கு ஏற்ற ${kind}.`,
      categorySlug: "kids-family",
      tags: ["kids", "family"],
      venueKey: pick(["semmozhi-poonga", "phoenix-marketcity", "forum-vijaya-mall"]),
      organizerKey: "kids-first-chennai",
      startOffsetDays: int(-5, 90),
      startHour: 10,
      startMinute: 0,
      durationHours: 2,
      price_type: pick(["free", "paid"]),
      price_min: 100,
      price_max: 400,
      languages: ["English", "Tamil"],
      age_suitability: "kids",
      accessibility: { wheelchair: true },
      confidence: 1,
      verification_state: "confirmed",
      moderation_status: "approved",
      source_type: "organizer",
    });
  }

  // --- Community & volunteering ---
  for (let i = 0; i < 14; i++) {
    const kind = pick(COMMUNITY_EN);
    addEvent({
      title_en: `Community ${kind}`,
      title_ta: `சமூக நிகழ்வு: ${kind}`,
      description_en: `A volunteer-run ${kind}. No prior experience needed; just show up.`,
      description_ta: `தொண்டர்கள் நடத்தும் ${kind}. முன் அனுபவம் தேவையில்லை.`,
      categorySlug: "community-volunteering",
      tags: ["community", "volunteering"],
      venueKey: pick(["besant-nagar-beach", "marina-lighthouse", "porur-clubhouse"]),
      organizerKey: "chennai-volunteers-network",
      startOffsetDays: int(-5, 90),
      startHour: 7,
      startMinute: 0,
      durationHours: 3,
      price_type: "free",
      languages: ["Tamil", "English"],
      age_suitability: "all_ages",
      accessibility: {},
      confidence: 1,
      verification_state: "confirmed",
      moderation_status: "approved",
      source_type: "curator",
      weather_dependent: true,
    });
  }

  // --- College fests ---
  for (let i = 0; i < 10; i++) {
    const idx = int(0, COLLEGE_FEST_NAMES.length - 1);
    addEvent({
      title_en: `${COLLEGE_FEST_NAMES[idx]} — Day ${int(1, 3)}`,
      title_ta: `${COLLEGE_FEST_NAMES[idx]} — நாள் ${int(1, 3)}`,
      description_en: `${COLLEGE_FEST_NAMES[idx]} brings pro-shows, competitions and workshops to campus over three days.`,
      description_ta: `${COLLEGE_FEST_NAMES[idx]} மூன்று நாட்கள் நிகழ்ச்சிகள், போட்டிகள், பட்டறைகள்.`,
      categorySlug: "college-fests",
      tags: ["college-fest", "campus"],
      venueKey: pick(["iit-madras", "anna-university"]),
      organizerKey: pick(["anna-univ-fest-committee", "cs-student-council-iitm"]),
      startOffsetDays: int(-5, 120),
      startHour: 17,
      startMinute: 0,
      durationHours: 4,
      price_type: pick(["free", "paid"]),
      price_min: 100,
      price_max: 600,
      languages: ["English", "Tamil"],
      age_suitability: "all_ages",
      accessibility: { wheelchair: true },
      confidence: 1,
      verification_state: "confirmed",
      moderation_status: "approved",
      source_type: "organizer",
    });
  }

  // --- Hackathons ---
  for (let i = 0; i < 8; i++) {
    const name = pick(HACKATHON_NAMES);
    addEvent({
      title_en: `${name} 2027`,
      title_ta: `${name} 2027`,
      description_en: `A 24-36 hour hackathon: ${name}. Teams of up to 4; mentors and prizes on site.`,
      description_ta: `24-36 மணி நேர ஹேக்கத்தான்: ${name}.`,
      categorySlug: "hackathons",
      tags: ["hackathon", "tech"],
      venueKey: pick(["omr-tidel-park", "iit-madras"]),
      organizerKey: "hackchennai",
      startOffsetDays: int(-5, 100),
      startHour: 9,
      startMinute: 0,
      durationHours: 30,
      price_type: "free",
      languages: ["English"],
      age_suitability: "all_ages",
      accessibility: {},
      confidence: 1,
      verification_state: "confirmed",
      moderation_status: "approved",
      source_type: "organizer",
    });
  }

  // --- A handful of recurring weekly events ---
  addEvent({
    title_en: "Sunday morning kolam & konnakol for kids",
    title_ta: "ஞாயிறு காலை கோலம் & கொன்னக்கோல் குழந்தைகளுக்கு",
    description_en: "A weekly Sunday-morning session mixing kolam drawing with Carnatic rhythm basics, for ages 5-10.",
    description_ta: "ஒவ்வொரு ஞாயிறும் கோலம் மற்றும் கர்நாடக தாள அடிப்படைகள், 5-10 வயதுக்கு.",
    categorySlug: "kids-family",
    tags: ["kids", "recurring", "weekly"],
    venueKey: "semmozhi-poonga",
    organizerKey: "kids-first-chennai",
    startOffsetDays: ((7 - new Date().getDay()) % 7) || 7,
    startHour: 9,
    startMinute: 0,
    durationHours: 1,
    recurrence_rule: "FREQ=WEEKLY;BYDAY=SU",
    price_type: "paid",
    price_min: 300,
    price_max: 300,
    languages: ["Tamil", "English"],
    age_suitability: "kids",
    accessibility: {},
    confidence: 1,
    verification_state: "organizer_confirmed",
    moderation_status: "approved",
    source_type: "organizer",
  });
  addEvent({
    title_en: "Tuesday evening open-mic poetry (Tamil & English)",
    title_ta: "செவ்வாய் மாலை ஓப்பன்-மைக் கவிதை (தமிழ் & ஆங்கிலம்)",
    description_en: "A weekly open mic for poets writing in Tamil or English. Sign-ups at the door, five minutes per slot.",
    description_ta: "தமிழ் அல்லது ஆங்கிலத்தில் எழுதும் கவிஞர்களுக்கான வாராந்திர ஓப்பன் மைக்.",
    categorySlug: "literature-books",
    tags: ["poetry", "open-mic", "recurring", "weekly"],
    venueKey: "amethyst",
    organizerKey: "chennai-reads",
    startOffsetDays: ((2 - new Date().getDay() + 7) % 7) || 7,
    startHour: 19,
    startMinute: 0,
    durationHours: 2,
    recurrence_rule: "FREQ=WEEKLY;BYDAY=TU",
    price_type: "free",
    languages: ["Tamil", "English", "Mixed"],
    age_suitability: "all_ages",
    accessibility: {},
    confidence: 1,
    verification_state: "organizer_confirmed",
    moderation_status: "approved",
    source_type: "organizer",
  });

  // --- Moderation-queue fodder: low-confidence poster extractions awaiting review ---
  for (let i = 0; i < 10; i++) {
    const topic = pick(WORKSHOP_TOPICS_EN);
    addEvent({
      title_en: `[unconfirmed] ${topic} workshop`,
      title_ta: `[உறுதிசெய்யப்படாதது] ${topic} பட்டறை`,
      description_en: `Extracted from a submitted poster — date/time/venue need human confirmation before this goes live.`,
      description_ta: `பதிவேற்றப்பட்ட விளம்பரப் படத்திலிருந்து பிரித்தெடுக்கப்பட்டது — உறுதிப்படுத்தல் தேவை.`,
      categorySlug: "workshops",
      tags: ["workshop", "needs-review"],
      venueKey: pick(venueKeys),
      organizerKey: pick(organizerKeys),
      startOffsetDays: int(1, 60),
      startHour: 11,
      startMinute: 0,
      durationHours: 2,
      price_type: "paid",
      price_min: 300,
      price_max: 900,
      languages: ["English"],
      age_suitability: "all_ages",
      accessibility: {},
      confidence: pick([0.4, 0.5, 0.55, 0.62]),
      verification_state: "needs_review",
      moderation_status: "pending",
      source_type: "email",
    });
  }

  // --- A few from an unverified organizer, flagged for the fraud warning / scam checks ---
  for (let i = 0; i < 4; i++) {
    addEvent({
      title_en: `Mega Celebrity Night — Guest TBA #${i + 1}`,
      title_ta: `மெகா செலிபிரிட்டி நைட் — விருந்தினர் பின்னர் அறிவிப்பு #${i + 1}`,
      description_en: "Advance booking only, limited seats, pay via UPI to confirm your seat.",
      description_ta: "முன்பதிவு மட்டும், இடங்கள் குறைவு, UPI மூலம் பணம் செலுத்தி இடத்தை உறுதி செய்யவும்.",
      categorySlug: "music",
      tags: ["paid", "unverified"],
      venueKey: pick(venueKeys),
      organizerKey: "unverified-newbie-promo",
      startOffsetDays: int(3, 45),
      startHour: 19,
      startMinute: 0,
      durationHours: 3,
      price_type: "paid",
      price_min: 999,
      price_max: 4999,
      ticket_url: "https://bit.ly/mega-celeb-night-tickets",
      languages: ["Tamil", "English"],
      age_suitability: "all_ages",
      accessibility: {},
      confidence: 0.7,
      verification_state: "needs_review",
      moderation_status: "flagged",
      source_type: "manual",
    });
  }

  // --- Cancelled / postponed samples so feed-update behaviour is testable ---
  addEvent({
    title_en: "CANCELLED SAMPLE — Outdoor jazz evening",
    title_ta: "ரத்து செய்யப்பட்டது — வெளிப்புற ஜாஸ் மாலை",
    description_en: "This sample event is seeded already cancelled, to demonstrate STATUS:CANCELLED propagation in calendar feeds.",
    description_ta: "நாள்காட்டி ஊட்டங்களில் ரத்து நிலை எப்படி காட்டப்படுகிறது என்பதை காட்ட, இந்த மாதிரி நிகழ்வு ரத்து செய்யப்பட்ட நிலையில் சேர்க்கப்பட்டுள்ளது.",
    categorySlug: "music",
    tags: ["demo-data", "sample"],
    venueKey: "besant-nagar-beach",
    organizerKey: "chennai-indie-collective",
    startOffsetDays: 20,
    startHour: 18,
    startMinute: 30,
    durationHours: 2,
    price_type: "free",
    languages: ["English"],
    age_suitability: "all_ages",
    accessibility: {},
    status: "cancelled",
    confidence: 1,
    verification_state: "organizer_confirmed",
    moderation_status: "approved",
    source_type: "demo",
  });
  addEvent({
    title_en: "POSTPONED SAMPLE — Heritage walk, Egmore",
    title_ta: "தள்ளிவைக்கப்பட்டது — எழும்பூர் பாரம்பரிய நடைப்பயணம்",
    description_en: "This sample event is seeded already postponed, to demonstrate STATUS:TENTATIVE / rescheduling in calendar feeds.",
    description_ta: "நாள்காட்டி ஊட்டங்களில் தள்ளிவைக்கும் நிலை எப்படி காட்டப்படுகிறது என்பதை காட்ட மாதிரி நிகழ்வு.",
    categorySlug: "talks-lectures",
    tags: ["demo-data", "sample"],
    venueKey: "the-hindu-park",
    organizerKey: "egmore-art-collective",
    startOffsetDays: 15,
    startHour: 8,
    startMinute: 0,
    durationHours: 2,
    price_type: "free",
    languages: ["English", "Tamil"],
    age_suitability: "all_ages",
    accessibility: {},
    status: "postponed",
    confidence: 1,
    verification_state: "organizer_confirmed",
    moderation_status: "approved",
    source_type: "demo",
  });

  // --- Seeded near-duplicates (same real event submitted via two channels) for dedup testing ---
  addEvent({
    title_en: "Sikkil Gurucharan — Carnatic Vocal Kutcheri",
    title_ta: "சிக்கில் குருசரண் — கர்நாடக இசைக் கச்சேரி",
    description_en: "Organizer-submitted listing.",
    description_ta: "அமைப்பாளர் சமர்ப்பித்த பட்டியல்.",
    categorySlug: "music",
    subcategorySlug: "carnatic",
    art_form: "Carnatic vocal",
    tags: ["kutcheri", "carnatic", "dedup-sample"],
    venueKey: "music-academy",
    organizerKey: "madras-kutcheri-trust",
    startOffsetDays: 25,
    startHour: 18,
    startMinute: 0,
    durationHours: 2,
    price_type: "paid",
    price_min: 200,
    price_max: 800,
    languages: ["Tamil"],
    age_suitability: "all_ages",
    accessibility: { wheelchair: true },
    confidence: 1,
    verification_state: "organizer_confirmed",
    moderation_status: "approved",
    source_type: "organizer",
  });
  addEvent({
    title_en: "Sri Sikkil Gurucharan Kutcheri @ Music Academy",
    title_ta: "ஸ்ரீ சிக்கில் குருசரண் கச்சேரி @ இசை அகாதமி",
    description_en: "Curator-submitted listing from a sabha's public ICS feed — likely the same concert as another listing; flagged for merge review.",
    description_ta: "சபாவின் பொது ICS ஊட்டத்திலிருந்து பெறப்பட்டது — மற்றொரு பட்டியலுடன் ஒன்றிணைக்கப்பட வேண்டியிருக்கலாம்.",
    categorySlug: "music",
    subcategorySlug: "carnatic",
    art_form: "Carnatic vocal",
    tags: ["kutcheri", "carnatic", "dedup-sample"],
    venueKey: "music-academy",
    organizerKey: "madras-kutcheri-trust",
    startOffsetDays: 25,
    startHour: 18,
    startMinute: 0,
    durationHours: 2,
    price_type: "paid",
    price_min: 200,
    price_max: 800,
    languages: ["Tamil"],
    age_suitability: "all_ages",
    accessibility: { wheelchair: true },
    confidence: 0.8,
    verification_state: "needs_review",
    moderation_status: "pending",
    source_type: "feed",
  });

  return events;
}

export { slugify };
