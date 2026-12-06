// Reference data for Chennai: neighbourhoods, categories, and well-known public
// venue names. Venues are real, well-known Chennai locations used purely as
// realistic venue-database entries; every EVENT seeded against them is
// fictional sample data (source_type = 'demo', tagged 'demo-data') — see seed/run.ts.

export const NEIGHBOURHOODS = [
  { slug: "mylapore", name_en: "Mylapore", name_ta: "மயிலாப்பூர்" },
  { slug: "t-nagar", name_en: "T. Nagar", name_ta: "தி. நகர்" },
  { slug: "adyar", name_en: "Adyar", name_ta: "அடையார்" },
  { slug: "besant-nagar", name_en: "Besant Nagar", name_ta: "பெசன்ட் நகர்" },
  { slug: "anna-nagar", name_en: "Anna Nagar", name_ta: "அண்ணா நகர்" },
  { slug: "velachery", name_en: "Velachery", name_ta: "வேளச்சேரி" },
  { slug: "omr", name_en: "OMR", name_ta: "ஓ.எம்.ஆர்" },
  { slug: "ecr", name_en: "ECR", name_ta: "ஈ.சி.ஆர்" },
  { slug: "tambaram", name_en: "Tambaram", name_ta: "தாம்பரம்" },
  { slug: "guindy", name_en: "Guindy", name_ta: "கிண்டி" },
  { slug: "egmore", name_en: "Egmore", name_ta: "எழும்பூர்" },
  { slug: "nungambakkam", name_en: "Nungambakkam", name_ta: "நுங்கம்பாக்கம்" },
  { slug: "kilpauk", name_en: "Kilpauk", name_ta: "கில்பாக்" },
  { slug: "triplicane", name_en: "Triplicane", name_ta: "திருவல்லிக்கேணி" },
  { slug: "perambur", name_en: "Perambur", name_ta: "பெரம்பூர்" },
  { slug: "porur", name_en: "Porur", name_ta: "போரூர்" },
] as const;

export const CATEGORIES: Array<{
  slug: string;
  name_en: string;
  name_ta: string;
  subcategories?: Array<{ slug: string; name_en: string; name_ta: string }>;
}> = [
  {
    slug: "music",
    name_en: "Music",
    name_ta: "இசை",
    subcategories: [
      { slug: "carnatic", name_en: "Carnatic", name_ta: "கர்நாடக இசை" },
      { slug: "indie-rock", name_en: "Indie / Rock", name_ta: "இன்டி / ராக்" },
      { slug: "film-music", name_en: "Film music", name_ta: "திரைப்பட இசை" },
    ],
  },
  {
    slug: "dance",
    name_en: "Dance",
    name_ta: "நடனம்",
    subcategories: [
      { slug: "bharatanatyam", name_en: "Bharatanatyam", name_ta: "பரதநாட்டியம்" },
      { slug: "contemporary-dance", name_en: "Contemporary", name_ta: "சமகால நடனம்" },
    ],
  },
  { slug: "theatre", name_en: "Theatre", name_ta: "நாடகம்" },
  { slug: "talks-lectures", name_en: "Talks & Lectures", name_ta: "உரைகள்" },
  { slug: "workshops", name_en: "Workshops", name_ta: "பட்டறைகள்" },
  {
    slug: "tech",
    name_en: "Tech",
    name_ta: "தொழில்நுட்பம்",
    subcategories: [
      { slug: "meetup", name_en: "Meetup", name_ta: "சந்திப்பு" },
      { slug: "conference", name_en: "Conference", name_ta: "மாநாடு" },
    ],
  },
  { slug: "art-exhibitions", name_en: "Art & Exhibitions", name_ta: "கலைக்காட்சி" },
  { slug: "film-screenings", name_en: "Film Screenings", name_ta: "திரைப்பட காட்சி" },
  { slug: "literature-books", name_en: "Literature & Books", name_ta: "இலக்கியம்" },
  { slug: "festivals-fairs", name_en: "Festivals & Fairs", name_ta: "திருவிழாக்கள்" },
  { slug: "sports-fitness", name_en: "Sports & Fitness", name_ta: "விளையாட்டு" },
  { slug: "kids-family", name_en: "Kids & Family", name_ta: "குழந்தைகள் & குடும்பம்" },
  { slug: "community-volunteering", name_en: "Community & Volunteering", name_ta: "சமூகம் & தொண்டு" },
  { slug: "college-fests", name_en: "College Fests", name_ta: "கல்லூரி விழாக்கள்" },
  { slug: "hackathons", name_en: "Hackathons", name_ta: "ஹேக்கத்தான்" },
];

export interface VenueSeed {
  key: string;
  name_en: string;
  name_ta?: string;
  neighbourhood: string;
  address: string;
  lat: number;
  lng: number;
  nearest_metro?: string;
  nearest_bus?: string;
}

export const VENUES: VenueSeed[] = [
  { key: "music-academy", name_en: "The Music Academy", name_ta: "இசை அகாதமி", neighbourhood: "mylapore", address: "New No. 168, TTK Road, Royapettah", lat: 13.0398, lng: 80.2602, nearest_metro: "Nandanam", nearest_bus: "TTK Road" },
  { key: "narada-gana-sabha", name_en: "Narada Gana Sabha", name_ta: "நாரத கான சபா", neighbourhood: "mylapore", address: "Sir T. Vijayaraghavachariar Rd, Alwarpet", lat: 13.0339, lng: 80.2534, nearest_metro: "Alwarpet", nearest_bus: "Eldams Road" },
  { key: "kalakshetra", name_en: "Kalakshetra Foundation", name_ta: "கலாக்ஷேத்ரா", neighbourhood: "besant-nagar", address: "Thiruvanmiyur", lat: 12.9985, lng: 80.2591, nearest_bus: "Kalakshetra Colony" },
  { key: "sabha-krishna-gana", name_en: "Krishna Gana Sabha", name_ta: "கிருஷ்ண கான சபா", neighbourhood: "t-nagar", address: "Vani Mahal, GN Chetty Road", lat: 13.0423, lng: 80.2372, nearest_metro: "Ashok Nagar", nearest_bus: "GN Chetty Road" },
  { key: "sir-mutha-hall", name_en: "Sir Mutha Venkatasubba Rao Concert Hall", name_ta: "சர் முத்தா அரங்கம்", neighbourhood: "nungambakkam", address: "Harrington Road", lat: 13.0569, lng: 80.2434, nearest_bus: "Harrington Road" },
  { key: "amethyst", name_en: "Amethyst Café Courtyard", name_ta: "அமெதிஸ்ட்", neighbourhood: "nungambakkam", address: "Whites Road", lat: 13.0603, lng: 80.2621, nearest_bus: "Gemini" },
  { key: "unwind-centre", name_en: "Unwind Centre", name_ta: "அன்வைண்ட் சென்டர்", neighbourhood: "nungambakkam", address: "Khader Nawaz Khan Road", lat: 13.0574, lng: 80.2496, nearest_bus: "KNK Road" },
  { key: "phoenix-marketcity", name_en: "Phoenix MarketCity", name_ta: "பீனிக்ஸ் மார்க்கெட்சிட்டி", neighbourhood: "velachery", address: "Velachery Main Road", lat: 12.9909, lng: 80.2180, nearest_metro: "Phoenix Market City", nearest_bus: "Velachery Bus Depot" },
  { key: "sathyam-cinemas", name_en: "Sathyam Cinemas", name_ta: "சத்யம் சினிமாஸ்", neighbourhood: "egmore", address: "Thanikachalam Road, Royapettah", lat: 13.0569, lng: 80.2609, nearest_bus: "Royapettah" },
  { key: "iit-madras", name_en: "IIT Madras, Central Lecture Theatre", name_ta: "ஐ.ஐ.டி சென்னை", neighbourhood: "guindy", address: "IIT Madras Campus, Adyar", lat: 12.9915, lng: 80.2336, nearest_metro: "IIT Madras", nearest_bus: "IIT Gate" },
  { key: "anna-university", name_en: "Anna University, CEG Campus", name_ta: "அண்ணா பல்கலைக்கழகம்", neighbourhood: "guindy", address: "Sardar Patel Road", lat: 13.0106, lng: 80.2353, nearest_metro: "Guindy", nearest_bus: "Guindy" },
  { key: "voc-ground", name_en: "V.O.C. Nagar Grounds", name_ta: "வ.உ.சி நகர் மைதானம்", neighbourhood: "t-nagar", address: "Vani Mahal area", lat: 13.0409, lng: 80.2367, nearest_metro: "Ashok Nagar" },
  { key: "dakshinachitra", name_en: "DakshinaChitra Museum", name_ta: "தக்ஷிணசித்ரா", neighbourhood: "ecr", address: "East Coast Road, Muttukadu", lat: 12.8152, lng: 80.2440 },
  { key: "semmozhi-poonga", name_en: "Semmozhi Poonga", name_ta: "செம்மொழி பூங்கா", neighbourhood: "nungambakkam", address: "Cathedral Road", lat: 13.0486, lng: 80.2535, nearest_bus: "Cathedral Road" },
  { key: "goethe-institut", name_en: "Goethe-Institut / Max Mueller Bhavan", name_ta: "கோத்தே நிறுவனம்", neighbourhood: "nungambakkam", address: "Ritherdon Road, Kilpauk", lat: 13.0784, lng: 80.2444 },
  { key: "british-council", name_en: "British Council", name_ta: "பிரிட்டிஷ் கவுன்சில்", neighbourhood: "anna-nagar", address: "Anna Salai", lat: 13.0604, lng: 80.2496 },
  { key: "forum-vijaya-mall", name_en: "Forum Vijaya Mall", name_ta: "ஃபோரம் விஜயா மால்", neighbourhood: "t-nagar", address: "Vadapalani", lat: 13.0502, lng: 80.2122, nearest_metro: "Vadapalani" },
  { key: "express-avenue", name_en: "Express Avenue Mall", name_ta: "எக்ஸ்பிரஸ் அவென்யூ", neighbourhood: "egmore", address: "Royapettah High Road", lat: 13.0592, lng: 80.2645, nearest_metro: "Thousand Lights" },
  { key: "woodlands-theatre", name_en: "Woodlands Theatre, Mambalam", name_ta: "உட்லாண்ட்ஸ் தியேட்டர்", neighbourhood: "t-nagar", address: "Mambalam", lat: 13.0355, lng: 80.2245 },
  { key: "the-hindu-park", name_en: "The Hindu Media Resource Centre", name_ta: "தி இந்து மீடியா மையம்", neighbourhood: "kilpauk", address: "Kasturi Buildings", lat: 13.0720, lng: 80.2438 },
  { key: "besant-nagar-beach", name_en: "Besant Nagar Beach (Elliot's Beach)", name_ta: "பெசன்ட் நகர் கடற்கரை", neighbourhood: "besant-nagar", address: "Elliot's Beach Road", lat: 13.0003, lng: 80.2693 },
  { key: "marina-lighthouse", name_en: "Marina Beach, Lighthouse Grounds", name_ta: "மரீனா கடற்கரை", neighbourhood: "triplicane", address: "Marina Beach", lat: 13.0478, lng: 80.2824 },
  { key: "co-optex-grounds", name_en: "YMCA Grounds, Nandanam", name_ta: "YMCA மைதானம்", neighbourhood: "nungambakkam", address: "Nandanam", lat: 13.0330, lng: 80.2366, nearest_metro: "Nandanam" },
  { key: "sir-ivan-stadium", name_en: "Jawaharlal Nehru Indoor Stadium", name_ta: "ஜவாஹர்லால் நேரு உள்விளை அரங்கம்", neighbourhood: "egmore", address: "Periyar EVR High Road", lat: 13.0775, lng: 80.2644 },
  { key: "omr-tidel-park", name_en: "TIDEL Park", name_ta: "டைடல் பார்க்", neighbourhood: "omr", address: "Taramani, OMR", lat: 12.9865, lng: 80.2451 },
  { key: "porur-clubhouse", name_en: "Porur Lake Clubhouse", name_ta: "போரூர் ஏரி கிளப்ஹவுஸ்", neighbourhood: "porur", address: "Porur Lake Road", lat: 13.0379, lng: 80.1565 },
  { key: "perambur-railway-institute", name_en: "Southern Railway Institute", name_ta: "தென் இரயில்வே நிறுவனம்", neighbourhood: "perambur", address: "Perambur Loco Works Road", lat: 13.1098, lng: 80.2305 },
  { key: "tambaram-sanatorium", name_en: "Tambaram Christian College Grounds", name_ta: "தாம்பரம் கிறிஸ்தவக் கல்லூரி மைதானம்", neighbourhood: "tambaram", address: "GST Road, Tambaram", lat: 12.9249, lng: 80.1000 },
  { key: "vgp-golden-beach", name_en: "VGP Golden Beach", name_ta: "VGP கோல்டன் பீச்", neighbourhood: "ecr", address: "ECR, Injambakkam", lat: 12.8973, lng: 80.2492 },
];

export const ORGANIZERS = [
  { key: "madras-kutcheri-trust", name_en: "Madras Kutcheri Trust", name_ta: "மதராஸ் கச்சேரி அறக்கட்டளை", verification_level: "trusted_partner", domain: "madraskutcheritrust.org" },
  { key: "chennai-indie-collective", name_en: "Chennai Indie Collective", name_ta: "சென்னை இன்டி கூட்டமைப்பு", verification_level: "verified_org", domain: "chennaiindie.in" },
  { key: "margazhi-sabha-federation", name_en: "Margazhi Sabha Federation", name_ta: "மார்கழி சபா கூட்டமைப்பு", verification_level: "trusted_partner", domain: "margazhisabhas.org" },
  { key: "natyarpana-dance-co", name_en: "Natyarpana Dance Company", name_ta: "நாட்டியார்ப்பணா நடன அமைப்பு", verification_level: "verified_org", domain: "natyarpana.in" },
  { key: "madras-players", name_en: "The Madras Players", name_ta: "தி மதராஸ் பிளேயர்ஸ்", verification_level: "trusted_partner", domain: "madrasplayers.org" },
  { key: "chennai-tech-guild", name_en: "Chennai Tech Guild", name_ta: "சென்னை டெக் கில்ட்", verification_level: "verified_org", domain: "chennaitechguild.dev" },
  { key: "cs-student-council-iitm", name_en: "IIT Madras CS Student Council", name_ta: "ஐஐடிஎம் மாணவர் குழு", verification_level: "verified_org", domain: "cse.iitm.ac.in" },
  { key: "egmore-art-collective", name_en: "Egmore Art Collective", name_ta: "எழும்பூர் கலை கூட்டமைப்பு", verification_level: "email_verified", domain: null },
  { key: "chennai-reads", name_en: "Chennai Reads Literary Circle", name_ta: "சென்னை ரீட்ஸ் இலக்கிய வட்டம்", verification_level: "verified_org", domain: "chennaireads.in" },
  { key: "ecr-film-society", name_en: "ECR Film Society", name_ta: "ஈசிஆர் திரைப்பட சங்கம்", verification_level: "email_verified", domain: null },
  { key: "velachery-runners-club", name_en: "Velachery Runners Club", name_ta: "வேளச்சேரி ரன்னர்ஸ் கிளப்", verification_level: "email_verified", domain: null },
  { key: "kids-first-chennai", name_en: "Kids First Chennai", name_ta: "கிட்ஸ் ஃபர்ஸ்ட் சென்னை", verification_level: "verified_org", domain: "kidsfirstchennai.org" },
  { key: "chennai-volunteers-network", name_en: "Chennai Volunteers Network", name_ta: "சென்னை தொண்டர் வலையமைப்பு", verification_level: "verified_org", domain: "cvn.org.in" },
  { key: "anna-univ-fest-committee", name_en: "Anna University Fest Committee", name_ta: "அண்ணா பல்கலை விழா குழு", verification_level: "verified_org", domain: "annauniv.edu" },
  { key: "hackchennai", name_en: "HackChennai Community", name_ta: "ஹேக்சென்னை சமூகம்", verification_level: "verified_org", domain: "hackchennai.dev" },
  { key: "unverified-newbie-promo", name_en: "StarEvents Promotions", name_ta: "ஸ்டார் நிகழ்வுகள்", verification_level: "unverified", domain: null },
];
