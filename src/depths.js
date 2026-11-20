// A 21 m trawler occupies about 5.3 scene units.
export const METRES = 4;
export const SECTION_DEPTH = 44 / METRES;
export const BOTTOM_DEPTH = 160 / METRES;
export const WIDE_TARGET_Y = -5.4;
export const SEA_WIDTH = 20;
export const EXTERIOR = 1;
export const SUBMERGED = 2;

export function bedHeight(x, z) {
  return -BOTTOM_DEPTH + .56 * Math.sin(x * .16 + z * .11)
    + .30 * Math.cos(z * .34 - x * .13) + .035 * Math.sin(x * 4 + z);
}
