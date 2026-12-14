import type { Team } from "@fotmob/espn";

function rgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.padEnd(6, "0").slice(0, 6), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function distance(a: string, b: string) {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

const valid = (hex?: string) => (hex && /^[0-9a-f]{6}$/i.test(hex) ? hex : undefined);

export interface TeamPaint {
  /** Fill, `#rrggbb`. */
  fill: string;
  /** Readable text on the fill. */
  ink: string;
}

const paint = (hex: string): TeamPaint => ({
  fill: `#${hex}`,
  ink: luminance(hex) > 0.4 ? "#111827" : "#ffffff",
});

/**
 * Colours for both sides: each team's own colour, the away side switching to its alternate
 * (or a neutral) when the two are too close to tell apart.
 */
export function matchPaints(home: Team, away: Team): { home: TeamPaint; away: TeamPaint } {
  const h = valid(home.color) ?? "2563eb";
  let a = valid(away.color) ?? "f97316";
  if (distance(h, a) < 90) {
    const alt = valid(away.alternateColor);
    a = alt && distance(h, alt) >= 90 ? alt : luminance(h) > 0.4 ? "1f2937" : "f8fafc";
  }
  return { home: paint(h), away: paint(a) };
}

export const teamFill = (team: Team) => `#${valid(team.color) ?? "64748b"}`;
