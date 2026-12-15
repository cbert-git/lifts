// "Where you rank": how your lifts compare with gym goers, from the StrengthLevel standards in
// strength-standards.json (men: the table ranks use; women: its `female` section). Pure maths, no UI.
// Every lift is judged at the bodyweight of the workout its set came from, never the one in Settings.

import * as S from './store.js';
import * as R from './ranks.js';

let STD = null;
try {
  STD = await fetch(new URL('strength-standards.json', import.meta.url)).then(r => r.json());
} catch {
  // Offline with no cache: the card says the data isn't available, everything else still works.
}
export const data = () => STD;

// Standard normal CDF (Abramowitz & Stegun 7.1.26, error < 2e-7) and its inverse (bisection).
const erf = x => {
  const s = Math.sign(x), a = Math.abs(x), t = 1 / (1 + 0.3275911 * a);
  return s * (1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a));
};
export const phi = z => 0.5 * (1 + erf(z / Math.SQRT2));
export function phiInv(p) {
  let lo = -8, hi = 8;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (phi(m) < p) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

// [Beginner … Elite] for one lift at this bodyweight, from the sex's table: interpolated between
// rows and clamped to the table's range, like ranks.js does.
function levelsFor(sex, liftId, bwLb) {
  const t = sex === 'female' ? STD.female : { bodyweights_lb: STD.bodyweights_lb, lifts: Object.fromEntries(STD.lifts.map(l => [l.id, l.standards])) };
  const rows = t?.lifts?.[liftId];
  if (!rows) return null;
  const bws = t.bodyweights_lb, bw = Math.min(Math.max(bwLb, bws[0]), bws[bws.length - 1]);
  const i = bws.findIndex(b => b >= bw);
  if (bws[i] === bw) return [...rows[i]];
  const f = (bw - bws[i - 1]) / (bws[i] - bws[i - 1]);
  return rows[i].map((hi, k) => rows[i - 1][k] + f * (hi - rows[i - 1][k]));
}

// Percent of gym goers (0–100, not rounded) below this estimated 1RM. The file gives five points
// (Beginner … Elite = stronger than 5, 20, 50, 80, 95%); between them the lift is interpolated on
// the normal scale, and past either end the nearest segment carries on, so the tails stay smooth.
export function pctFor(sex, liftId, bwLb, e1rm) {
  const lv = levelsFor(sex, liftId, bwLb);
  if (!lv) return null;
  const z = STD.tiers.map(t => phiInv(t.stronger_than_pct / 100));
  let k = 0;
  while (k < lv.length - 2 && e1rm > lv[k + 1]) k++;
  const span = lv[k + 1] - lv[k];
  const zz = span > 0 ? z[k] + ((e1rm - lv[k]) / span) * (z[k + 1] - z[k]) : z[k];
  return 100 * phi(zz);
}

// Whole number shown on the card: rounded down, and "99+" above 99 (never 100).
export const shownPct = p => (p > 99 ? '99+' : String(Math.max(0, Math.floor(p))));

// Each linked lift's best standing: the set that beats the most gym goers, judged at its own
// workout's bodyweight (sets from workouts without a bodyweight are skipped). One entry per lift,
// even when several saved exercises link to it; best first. [{ lift, name, lb, bw, pct }]
export function standings(sex) {
  const best = new Map();
  for (const x of S.state.exercises) {
    const lift = R.liftById(x.liftId);
    if (!lift) continue;
    for (const s of S.setsFor(x.muscle, x.name)) {
      if (!(s.bw > 0)) continue;
      const lb = R.e1rm(s.reps, s.weight || 0, lift, s.bw);
      if (lb === null) continue;
      const pct = pctFor(sex, lift.id, s.bw, lb);
      if (pct === null) continue;
      const cur = best.get(lift.id);
      if (!cur || pct > cur.pct || (pct === cur.pct && s.date > cur.date)) best.set(lift.id, { lift, name: x.name, lb, bw: s.bw, pct, date: s.date });
    }
  }
  return [...best.values()].sort((a, b) => b.pct - a.pct);
}

// Overall: the average of every lift's percentile (null with no lifts).
export const overall = list => (list.length ? list.reduce((t, x) => t + x.pct, 0) / list.length : null);
