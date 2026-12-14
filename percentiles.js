// "Where you rank": your best lifts against raw, drug-tested powerlifters, from percentiles.json
// (built from OpenPowerlifting by tools/build-percentiles.ps1). Pure maths, no UI.
// The table ships with the app and is cached for offline use; nothing is ever sent anywhere.
// Every estimate is judged at the bodyweight of the workout it came from, never the one in Settings.

import * as S from './store.js';
import * as R from './ranks.js';

let P = null;
try {
  P = await fetch(new URL('percentiles.json', import.meta.url)).then(r => r.json());
} catch {
  // Offline with no cache: the card says the data isn't available, everything else still works.
}

export const data = () => P;
export const LB_PER_KG = 2.20462;
export const LIFTS = [
  { key: 'squat', liftId: 'squat', name: 'Squat' },
  { key: 'bench', liftId: 'bench_press', name: 'Bench' },
  { key: 'deadlift', liftId: 'deadlift', name: 'Deadlift' },
  { key: 'total', liftId: null, name: 'Total' },
];

// IPF class for a bodyweight: { key: '83', label: '83 kg', lbFrom, lbTo } (lbTo null for the top class).
export function classFor(sex, bwLb) {
  const keys = P.classes[sex], kg = bwLb / LB_PER_KG;
  const limits = keys.filter(k => !k.endsWith('+')).map(Number);
  const i = limits.findIndex(l => kg <= l);
  const key = i >= 0 ? keys[i] : keys[keys.length - 1];
  return {
    key, label: `${key} kg`,
    lbFrom: i > 0 ? limits[i - 1] * LB_PER_KG : i < 0 ? limits[limits.length - 1] * LB_PER_KG : null,
    lbTo: i >= 0 ? limits[i] * LB_PER_KG : null,
  };
}

// Percent of lifters below `kg` (0–100, not rounded): the cutoffs make a piecewise-linear CDF.
// A run of equal cutoffs counts as lifters tied with you, who are not below you.
export function pctBelow(q, kg) {
  if (kg <= q[0]) return 0;
  if (kg > q[100]) return 100;
  let p = 0;
  while (p < 99 && q[p + 1] < kg) p++;
  const span = q[p + 1] - q[p];
  return p + (span > 0 ? (kg - q[p]) / span : 1);
}

// Whole number shown on the card: rounded down, and "99+" above the 99th percentile (never 100).
export const shownPct = (q, kg) => (kg > q[99] ? '99+' : String(Math.min(99, Math.floor(pctBelow(q, kg)))));

// The distribution's shape from its cutoffs: each 1% of lifters spread evenly between its two
// cutoffs, on a grid from the 1st to the 99th percentile (padded), then lightly smoothed.
// Skew stays as it is. Returns { lo, hi, pts: [{ kg, y }] } with y scaled to a max of 1.
export function density(q, n = 120) {
  const pad = (q[99] - q[1]) * 0.04;
  const lo = q[1] - pad, hi = q[99] + pad, w = (hi - lo) / n;
  const bins = new Array(n).fill(0);
  for (let p = 0; p < 100; p++) {
    const a = q[p], b = q[p + 1];
    if (b <= a) {   // everyone in this 1% lifted the same: all of it in one bin
      const i = Math.floor((a - lo) / w);
      if (i >= 0 && i < n) bins[i] += 1;
      continue;
    }
    const i0 = Math.max(0, Math.floor((a - lo) / w)), i1 = Math.min(n - 1, Math.floor((b - lo) / w));
    for (let i = i0; i <= i1; i++) {
      const from = Math.max(a, lo + i * w), to = Math.min(b, lo + (i + 1) * w);
      if (to > from) bins[i] += (to - from) / (b - a);
    }
  }
  const sigma = 2.5, k = [];
  for (let d = -8; d <= 8; d++) k.push(Math.exp(-(d * d) / (2 * sigma * sigma)));
  const smooth = bins.map((_, i) => {
    let s = 0, ws = 0;
    k.forEach((kv, j) => { const t = i + j - 8; if (t >= 0 && t < n) { s += bins[t] * kv; ws += kv; } });
    return s / ws;
  });
  const max = Math.max(...smooth) || 1;
  return { lo, hi, pts: smooth.map((y, i) => ({ kg: lo + (i + 0.5) * w, y: y / max })) };
}

// Your best estimated 1RM for squat, bench and deadlift: { lb, bw, date } each, from every set of
// every saved exercise linked to that lift, each judged at its own workout's bodyweight (sets from
// workouts without a bodyweight are skipped). Ties go to the later set. Total, once all three exist,
// is their sum at the heaviest of their three bodyweights. Lifts without an estimate are null.
export function bestLifts() {
  const out = {};
  for (const L of LIFTS.slice(0, 3)) {
    const lift = R.liftById(L.liftId);
    let best = null;
    if (lift) {
      for (const x of S.state.exercises.filter(e => e.liftId === L.liftId)) {
        for (const s of S.setsFor(x.muscle, x.name)) {
          if (!(s.bw > 0)) continue;
          const lb = R.e1rm(s.reps, s.weight || 0, lift, s.bw);
          if (lb === null) continue;
          if (!best || lb > best.lb || (lb === best.lb && s.date > best.date)) best = { lb, bw: s.bw, date: s.date };
        }
      }
    }
    out[L.key] = best;
  }
  const three = [out.squat, out.bench, out.deadlift];
  out.total = three.every(Boolean)
    ? { lb: three.reduce((t, b) => t + b.lb, 0), bw: Math.max(...three.map(b => b.bw)) } : null;
  return out;
}

// Where one lift sits: { cls, group: { n, q } | null, kg, pct, shown }.
export function standing(sex, liftKey, best) {
  const cls = classFor(sex, best.bw);
  const group = P.data[sex]?.[liftKey]?.[cls.key] || null;
  const kg = best.lb / LB_PER_KG;
  return group ? { cls, group, kg, pct: pctBelow(group.q, kg), shown: shownPct(group.q, kg) } : { cls, group, kg };
}
