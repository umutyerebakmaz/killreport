/**
 * One colour per team, team A first, so the team cards, the team swatches, the
 * timeline chart and the share card agree. The swatches are literal class
 * strings so Tailwind sees every one; TEAM_HEX is the same four for what
 * draws outside Tailwind (ECharts, the share card's image).
 *
 * Checked as a categorical palette on the dark surface (#2b2b2c): lightness
 * band, chroma, colour-blind separation and contrast all pass. Team C was
 * amber-400 until 2026-12-18; that yellow sat outside the dark lightness band
 * and every darker amber or orange fell too close to team B's red, so it is
 * violet-500 now.
 */
export const TEAM_SWATCH = [
  'bg-sky-500',
  'bg-red-500',
  'bg-violet-500',
  'bg-emerald-500',
];

export const TEAM_HEX = ['#0ea5e9', '#ef4444', '#a855f7', '#10b981'];
