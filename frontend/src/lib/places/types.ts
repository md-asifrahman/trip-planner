/** Text written in both languages. Long-form place content is kept inline rather than in the UI dictionary. */
export type L10n = { en: string; bn: string };

export type DivisionId = "chattogram";

export type DistrictId =
  | "coxs-bazar"
  | "bandarban"
  | "rangamati"
  | "khagrachari"
  | "chattogram"
  | "cumilla"
  | "noakhali";

export type PlaceCategory = "beach" | "island" | "hills" | "waterfall" | "lake" | "heritage" | "nature";

export type PlacePhoto = {
  src: string;
  author: string;
  license: string;
  sourceUrl: string;
};

export type Place = {
  id: string;
  division: DivisionId;
  district: DistrictId;
  category: PlaceCategory;
  name: L10n;
  lat: number;
  lng: number;
  summary: L10n;
  howToGo: L10n;
  stay: L10n;
  /** Rough local costs in taka; shown as a guide, not a quote. */
  cost: L10n;
  /** How long a visit usually takes. */
  duration: L10n;
  /** Months (1–12) when the place is at its best. */
  bestMonths: number[];
  tips: L10n[];
  /** Permits, closures, or safety rules a visitor must know before going. */
  warning?: L10n;
};
