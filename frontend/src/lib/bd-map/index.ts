import { BD_DISTRICTS, MAP_HEIGHT, MAP_WIDTH, PROJECTION } from "./districts";
import type { BdDistrict, BdDivisionId, L10n } from "./types";

export { BD_DISTRICTS, MAP_HEIGHT, MAP_WIDTH };
export type { BdDistrict, BdDivisionId, L10n };

export const BD_DIVISIONS: Record<BdDivisionId, L10n> = {
  dhaka: { en: "Dhaka", bn: "ঢাকা" },
  chattogram: { en: "Chattogram", bn: "চট্টগ্রাম" },
  rajshahi: { en: "Rajshahi", bn: "রাজশাহী" },
  khulna: { en: "Khulna", bn: "খুলনা" },
  barishal: { en: "Barishal", bn: "বরিশাল" },
  sylhet: { en: "Sylhet", bn: "সিলেট" },
  rangpur: { en: "Rangpur", bn: "রংপুর" },
  mymensingh: { en: "Mymensingh", bn: "ময়মনসিংহ" },
};

const BY_ID = new Map(BD_DISTRICTS.map((d) => [d.id, d]));

export function getBdDistrict(id: string) {
  return BY_ID.get(id);
}

/** SVG path data for a district; every ring is closed, holes rely on `fill-rule="evenodd"`. */
export function districtPath(d: BdDistrict) {
  return d.rings
    .map((r) => {
      let p = `M${r[0]} ${r[1]}`;
      for (let i = 2; i < r.length; i += 2) p += `L${r[i]} ${r[i + 1]}`;
      return `${p}Z`;
    })
    .join("");
}

function project(lat: number, lng: number): [number, number] {
  return [
    (lng - PROJECTION.minLng) * PROJECTION.k * PROJECTION.scale,
    (PROJECTION.maxLat - lat) * PROJECTION.scale,
  ];
}

// Bounding boxes, so a point is only tested against the few districts it could be in.
const BOXES = BD_DISTRICTS.map((d) => {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of d.rings) {
    for (let i = 0; i < r.length; i += 2) {
      minX = Math.min(minX, r[i]);
      maxX = Math.max(maxX, r[i]);
      minY = Math.min(minY, r[i + 1]);
      maxY = Math.max(maxY, r[i + 1]);
    }
  }
  return { d, minX, minY, maxX, maxY };
});

/** Even-odd ray cast across all of a district's rings, which also handles holes. */
function contains(d: BdDistrict, x: number, y: number) {
  let inside = false;
  for (const r of d.rings) {
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const xi = r[i];
      const yi = r[i + 1];
      const xj = r[j];
      const yj = r[j + 1];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

/** The district containing a coordinate, or undefined outside Bangladesh (or in a river gap). */
export function districtAt(lat: number, lng: number): BdDistrict | undefined {
  const [x, y] = project(lat, lng);
  return BOXES.find((b) => x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY && contains(b.d, x, y))?.d;
}

/**
 * Other names people type for a district: older spellings, alternative Bangla spellings and
 * well-known places inside it. The district's own English and Bangla names are always matched.
 */
const ALIASES: Record<string, string[]> = {
  chattogram: ["Chittagong", "Ctg", "চিটাগাং", "Patenga", "পতেঙ্গা", "Sitakunda", "সীতাকুণ্ড", "Mirsharai", "মীরসরাই", "Foy's Lake", "ফয়েজ লেক", "Khoiyachora", "খৈয়াছড়া"],
  "coxs-bazar": ["Coxs Bazar", "Cox Bazar", "Saint Martin", "St Martin", "St. Martin", "সেন্টমার্টিন", "সেন্ট মার্টিন", "Teknaf", "টেকনাফ", "Inani", "ইনানী", "Himchari", "হিমছড়ি", "Ramu", "রামু", "Maheshkhali", "মহেশখালী"],
  cumilla: ["Comilla", "Mainamati", "ময়নামতি", "Lalmai", "লালমাই"],
  rangamati: ["রাঙামাটি", "Sajek", "সাজেক", "Kaptai", "কাপ্তাই"],
  khagrachari: ["Khagrachhari", "Alutila", "আলুটিলা"],
  bandarban: ["Nilgiri", "নীলগিরি", "Boga Lake", "বগা লেক", "Nafakhum", "নাফাখুম", "Thanchi", "থানচি", "Keokradong", "কেওক্রাডং"],
  brahmanbaria: ["Brahamanbaria"],
  lakshmipur: ["Laxmipur"],
  noakhali: ["Nijhum Dwip", "নিঝুম দ্বীপ", "Hatiya", "হাতিয়া"],
  barishal: ["Barisal"],
  jhalokati: ["Jhalakathi", "Jhalakati"],
  patuakhali: ["Kuakata", "কুয়াকাটা"],
  jashore: ["Jessore"],
  bagerhat: ["Sixty Dome Mosque", "Shat Gombuj", "ষাট গম্বুজ"],
  bogura: ["Bogra", "Mahasthangarh", "মহাস্থানগড়"],
  chapainawabganj: ["Chapai Nawabganj", "Nawabganj", "চাঁপাই"],
  naogaon: ["Paharpur", "পাহাড়পুর"],
  dinajpur: ["Kantajew", "Kantaji", "কান্তজীউ"],
  sylhet: ["Jaflong", "জাফলং", "Ratargul", "রাতারগুল", "Bichanakandi", "বিছানাকান্দি", "Lalakhal", "লালাখাল", "Bholaganj", "ভোলাগঞ্জ"],
  moulvibazar: ["Maulvibazar", "Sreemangal", "Srimangal", "শ্রীমঙ্গল", "Lawachara", "লাউয়াছড়া", "Madhabkunda", "মাধবকুণ্ড"],
  sunamganj: ["Tanguar Haor", "টাঙ্গুয়ার হাওর", "Niladri", "নীলাদ্রি"],
  netrokona: ["Netrakona", "Birisiri", "বিরিশিরি"],
  narayanganj: ["Sonargaon", "সোনারগাঁ", "Panam", "পানাম"],
};

/** Lowercases and turns punctuation into spaces, so "Cox's Bazar," and "coxs bazar" compare equal. */
function normalize(text: string) {
  return ` ${text.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9ঀ-৿]+/g, " ").trim()} `;
}

// Longest terms first, so "Bholaganj" (Sylhet) is consumed before "Bhola" (a district) can match it.
const TERMS = BD_DISTRICTS.flatMap((d) =>
  [d.name.en, d.name.bn, ...(ALIASES[d.id] ?? [])].map((s) => ({ id: d.id, term: normalize(s).trim() }))
).sort((a, b) => b.term.length - a.term.length);

/** Districts named in free text such as a trip destination ("Sylhet · Sreemangal"). */
export function districtsInText(text: string | null | undefined): string[] {
  if (!text) return [];
  let haystack = normalize(text);
  const found = new Set<string>();
  for (const { id, term } of TERMS) {
    // Latin names must match whole words ("Feni" is not in "Phoenix"); Bangla has no space
    // between a name and its case ending ("সিলেটে"), so it matches as a substring.
    const needle = /[a-z]/.test(term) ? ` ${term} ` : term;
    if (!haystack.includes(needle)) continue;
    found.add(id);
    haystack = haystack.split(needle).join(" ".repeat(needle.length));
  }
  return [...found];
}

export type TripPlacement = {
  destination?: string | null;
  centerLat?: number | null;
  centerLng?: number | null;
  stops: Array<{ lat: number; lng: number }>;
};

/** Every district a trip touches: its map centre, its located stops, and districts its destination names. */
export function tripDistricts(trip: TripPlacement): Set<string> {
  const ids = new Set<string>(districtsInText(trip.destination));
  if (trip.centerLat != null && trip.centerLng != null) {
    const d = districtAt(trip.centerLat, trip.centerLng);
    if (d) ids.add(d.id);
  }
  for (const s of trip.stops) {
    const d = districtAt(s.lat, s.lng);
    if (d) ids.add(d.id);
  }
  return ids;
}
