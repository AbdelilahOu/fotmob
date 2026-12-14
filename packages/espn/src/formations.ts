import type { Slot } from "./types";

/**
 * Formation diagrams: Opta formation place (1–11, the roster's `formationPlace`) → slot in the
 * team's own frame (`x` 0 own goal → 100 opponent goal, `y` 0 right touchline → 100 left).
 * These are drawing positions for a lineup view, never tracked player positions.
 *
 * Verified against the 2026-12-13 fixtures (place ↔ position abbreviation): 4-2-3-1, 4-4-2,
 * 4-4-1-1, 4-3-3, 3-4-2-1. The others follow the same Opta numbering by analogy and are
 * unverified; check them when a fixture shows one (see DATA_SOURCES.md).
 */

const s = (x: number, y: number): Slot => ({ x, y });

const GK = s(5, 50);
const BACK_FOUR = { 2: s(26, 12), 5: s(22, 37), 6: s(22, 63), 3: s(26, 88) };
const BACK_THREE = { 6: s(22, 25), 5: s(20, 50), 4: s(22, 75) };
const BACK_FIVE = { 2: s(32, 10), 6: s(22, 30), 5: s(20, 50), 4: s(22, 70), 3: s(32, 90) };

type Table = Record<number, Slot>;

export const FORMATIONS: Record<string, Table> = {
  "4-2-3-1": {
    1: GK,
    ...BACK_FOUR,
    8: s(44, 38),
    4: s(44, 62),
    7: s(70, 15),
    10: s(70, 50),
    11: s(70, 85),
    9: s(90, 50),
  },
  "4-4-2": {
    1: GK,
    ...BACK_FOUR,
    7: s(56, 12),
    4: s(52, 38),
    8: s(52, 62),
    11: s(56, 88),
    10: s(88, 38),
    9: s(88, 62),
  },
  "4-4-1-1": {
    1: GK,
    ...BACK_FOUR,
    7: s(54, 12),
    4: s(50, 38),
    8: s(50, 62),
    11: s(54, 88),
    10: s(72, 50),
    9: s(90, 50),
  },
  "4-3-3": {
    1: GK,
    ...BACK_FOUR,
    4: s(42, 50),
    7: s(56, 30),
    8: s(56, 70),
    10: s(84, 15),
    9: s(90, 50),
    11: s(84, 85),
  },
  "4-1-4-1": {
    1: GK,
    ...BACK_FOUR,
    4: s(40, 50),
    7: s(60, 12),
    8: s(60, 38),
    10: s(60, 62),
    11: s(60, 88),
    9: s(90, 50),
  },
  "4-3-1-2": {
    1: GK,
    ...BACK_FOUR,
    4: s(42, 50),
    7: s(52, 30),
    8: s(52, 70),
    10: s(70, 50),
    11: s(88, 38),
    9: s(88, 62),
  },
  "3-4-2-1": {
    1: GK,
    ...BACK_THREE,
    2: s(52, 10),
    7: s(48, 37),
    8: s(48, 63),
    3: s(52, 90),
    10: s(72, 33),
    11: s(72, 67),
    9: s(90, 50),
  },
  "3-4-3": {
    1: GK,
    ...BACK_THREE,
    2: s(52, 10),
    7: s(48, 37),
    8: s(48, 63),
    3: s(52, 90),
    10: s(84, 15),
    9: s(90, 50),
    11: s(84, 85),
  },
  "3-5-2": {
    1: GK,
    ...BACK_THREE,
    2: s(54, 10),
    7: s(54, 32),
    11: s(46, 50),
    8: s(54, 68),
    3: s(54, 90),
    10: s(88, 38),
    9: s(88, 62),
  },
  "5-3-2": {
    1: GK,
    ...BACK_FIVE,
    7: s(52, 28),
    11: s(50, 50),
    8: s(52, 72),
    10: s(88, 38),
    9: s(88, 62),
  },
  "5-4-1": {
    1: GK,
    ...BACK_FIVE,
    7: s(56, 12),
    8: s(52, 38),
    10: s(52, 62),
    11: s(56, 88),
    9: s(90, 50),
  },
};

/** Formations whose place numbering was checked against real rosters. */
export const VERIFIED_FORMATIONS = ["4-2-3-1", "4-4-2", "4-4-1-1", "4-3-3", "3-4-2-1"] as const;

/** Fallback slot from the ESPN position abbreviation (`G`, `CD-L`, `AM-R`, `F`, …). */
export function slotForPosition(abbreviation: string): Slot {
  const abbr = abbreviation.toUpperCase();
  const exact: Record<string, Slot> = {
    G: GK,
    GK: GK,
    RB: s(26, 12),
    LB: s(26, 88),
    "CD-R": s(22, 37),
    "CD-L": s(22, 63),
    CD: s(20, 50),
    CB: s(20, 50),
    RWB: s(45, 10),
    LWB: s(45, 90),
    DM: s(42, 50),
    "DM-R": s(44, 38),
    "DM-L": s(44, 62),
    CM: s(50, 50),
    "CM-R": s(52, 38),
    "CM-L": s(52, 62),
    RM: s(56, 12),
    LM: s(56, 88),
    AM: s(70, 50),
    "AM-R": s(70, 15),
    "AM-L": s(70, 85),
    RF: s(84, 15),
    LF: s(84, 85),
    "CF-R": s(88, 38),
    RCF: s(88, 38),
    "CF-L": s(88, 62),
    LCF: s(88, 62),
    CF: s(90, 50),
    F: s(90, 50),
    ST: s(90, 50),
  };
  const slot = exact[abbr];
  if (slot) return slot;
  // Unknown code: pick the line from its first letter and the flank from an R/L suffix.
  const flank = /(^R|-R$)/.test(abbr) ? 20 : /(^L|-L$)/.test(abbr) ? 80 : 50;
  const depth = abbr.startsWith("D") ? 24 : abbr.startsWith("F") || abbr.endsWith("F") ? 88 : 54;
  return s(depth, flank);
}
