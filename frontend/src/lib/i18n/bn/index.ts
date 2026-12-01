import { admin } from "./admin";
import { auth } from "./auth";
import { budget } from "./budget";
import { common } from "./common";
import { dashboard } from "./dashboard";
import { explore } from "./explore";
import { landing } from "./landing";
import { map } from "./map";
import { trip } from "./trip";

/**
 * English source text → Bangla. Keys are the exact English strings passed to `t()`.
 * Each key should live in exactly one file; words several screens share belong in `common`.
 */
export const BN: Record<string, string> = {
  ...common,
  ...landing,
  ...auth,
  ...dashboard,
  ...trip,
  ...budget,
  ...admin,
  ...explore,
  ...map,
};
