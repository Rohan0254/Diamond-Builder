import { DEFAULT_STONE_TYPES, formatDynamicStoneTitle } from "../../lib/stone-types.js";

/**
 * Formats a stone's display title from DB StoneTypeConfig templates (or fallback seed rules),
 * supporting diamonds, colored diamonds (with intensity), and gemstones (with gemType).
 */
export function diamondTitle(diamond, stoneConfigOrTypes = DEFAULT_STONE_TYPES) {
  return formatDynamicStoneTitle(diamond, stoneConfigOrTypes);
}
