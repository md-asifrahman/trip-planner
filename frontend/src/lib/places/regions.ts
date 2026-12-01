import { BD_DIVISIONS, getBdDistrict } from "@/lib/bd-map";
import type { DistrictId, DivisionId, L10n } from "./types";

export const DIVISIONS: Record<DivisionId, L10n> = {
  chattogram: BD_DIVISIONS.chattogram,
};

const EXPLORER_DISTRICTS: DistrictId[] = [
  "coxs-bazar",
  "bandarban",
  "rangamati",
  "khagrachari",
  "chattogram",
  "cumilla",
  "noakhali",
];

/** Districts that have explorer places, named from the shared district map data. */
export const DISTRICTS = Object.fromEntries(
  EXPLORER_DISTRICTS.map((id) => {
    const d = getBdDistrict(id);
    if (!d) throw new Error(`Unknown district: ${id}`);
    return [id, { division: d.division as DivisionId, name: d.name }];
  })
) as Record<DistrictId, { division: DivisionId; name: L10n }>;
