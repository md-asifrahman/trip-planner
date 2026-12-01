export type L10n = { en: string; bn: string };

export type BdDivisionId =
  | "dhaka"
  | "chattogram"
  | "rajshahi"
  | "khulna"
  | "barishal"
  | "sylhet"
  | "rangpur"
  | "mymensingh";

export type BdDistrict = {
  /** Stable kebab-case id from the current official English name. */
  id: string;
  division: BdDivisionId;
  name: L10n;
  /** A point guaranteed to fall inside the district, used as a new trip's map centre. */
  center: { lat: number; lng: number };
  /** Flat [x0, y0, x1, y1, …] rings in map units; holes are separate rings (even-odd fill). */
  rings: number[][];
};
