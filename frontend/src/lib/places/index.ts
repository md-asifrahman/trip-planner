import type { Lang } from "@/lib/i18n/lang";
import { CHATTOGRAM_PLACES } from "./chattogram";
import { PHOTOS } from "./photos";
import { DISTRICTS, DIVISIONS } from "./regions";
import type { DistrictId, L10n, Place, PlaceCategory, PlacePhoto } from "./types";

export type { DistrictId, L10n, Place, PlaceCategory, PlacePhoto };
export { DISTRICTS, DIVISIONS };

export const PLACES: Place[] = [...CHATTOGRAM_PLACES];

/** English labels double as dictionary keys for `t()`. */
export const CATEGORY_LABELS: Record<PlaceCategory, string> = {
  beach: "Beaches",
  island: "Islands",
  hills: "Hills",
  waterfall: "Waterfalls",
  lake: "Lakes",
  heritage: "Heritage",
  nature: "Nature",
};

/** Activity category used when a place is added to a trip itinerary. */
export const ITINERARY_CATEGORY = "sightseeing";

export function getPlace(id: string) {
  return PLACES.find((p) => p.id === id);
}

export function placePhoto(place: Place): PlacePhoto | undefined {
  return PHOTOS[place.id];
}

export function pick(text: L10n, lang: Lang) {
  return text[lang];
}

export function districtName(id: DistrictId, lang: Lang) {
  return DISTRICTS[id].name[lang];
}

export function isGoodMonth(place: Place, month: number) {
  return place.bestMonths.includes(month);
}

/**
 * Collapses a month list into ranges ("Nov–Mar"), following the order the list is written in so
 * seasons that wrap past December stay in one range.
 */
export function monthRanges(months: number[], monthName: (m: number) => string) {
  const ranges: Array<[number, number]> = [];
  for (const m of months) {
    const last = ranges[ranges.length - 1];
    if (last && m === (last[1] % 12) + 1) last[1] = m;
    else ranges.push([m, m]);
  }
  return ranges
    .map(([a, b]) => (a === b ? monthName(a) : `${monthName(a)}–${monthName(b)}`))
    .join(", ");
}

/** Straight-line distance in km, for "nearby" suggestions. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}
