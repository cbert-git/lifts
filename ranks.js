// Strength ranks from strength-standards.json. Pure maths, no UI.
// All comparisons happen in lb (the file's unit); callers convert for display.

let STD = null;
try {
  STD = await fetch(new URL('strength-standards.json', import.meta.url)).then(r => r.json());
} catch {
  // Offline with no cache: ranks are unavailable, everything else still works.
}

export const LIFTS = STD?.lifts || [];
export const RANKS = ['Wood', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Champion', 'Titan', 'Olympian'];
export const RECORD_LIFTS = ['squat', 'bench_press', 'deadlift'];
const UNLIMITED_REPS = ['pull_ups', 'dips'];
const LB_PER_KG = 2.20462;

export const toLb = (v, unit) => (unit === 'kg' ? v * LB_PER_KG : v);
export const fromLb = (v, unit) => (unit === 'kg' ? v / LB_PER_KG : v);
export const liftById = id => LIFTS.find(l => l.id === id);

// Lift id whose name matches exactly (ignoring case), null if none,
// or undefined when the standards file couldn't load (so links aren't decided yet).
export function matchLift(name) {
  if (!STD) return undefined;
  return LIFTS.find(l => l.name.toLowerCase() === name.trim().toLowerCase())?.id || null;
}

// [Beginner, Novice, Intermediate, Advanced, Elite] at this bodyweight,
// interpolated between rows and clamped to the file's range.
export function levels(lift, bwLb) {
  const bws = STD.bodyweights_lb;
  const bw = Math.min(Math.max(bwLb, bws[0]), bws[bws.length - 1]);
  const i = bws.findIndex(b => b >= bw);
  if (bws[i] === bw) return [...lift.standards[i]];
  const t = (bw - bws[i - 1]) / (bws[i] - bws[i - 1]);
  return lift.standards[i].map((hi, k) => {
    const lo = lift.standards[i - 1][k];
    return lo + t * (hi - lo);
  });
}

// Minimum value for each rank, index-aligned with RANKS.
export function thresholds(lift, bwLb) {
  const [B, N, I, A, E] = levels(lift, bwLb);
  return [-Infinity, B, N, I, (I + A) / 2, A, (A + E) / 2, E, E + (E - A) / 2];
}

// Estimated one-rep max for one set, or null if the set doesn't count.
export function e1rm(reps, weightLb, lift, bwLb) {
  if (!(reps >= 1)) return null;
  if (reps > 12 && !UNLIMITED_REPS.includes(lift.id)) return null;
  const est = w => (reps === 1 ? w : w * (1 + reps / 30));
  if (lift.load === 'added_to_bodyweight') return est(bwLb + weightLb) - bwLb;
  return weightLb > 0 ? est(weightLb) : null;
}

// IPF class and record (kg) for squat, bench press and deadlift.
export function record(liftId, bwLb) {
  if (!STD || !RECORD_LIFTS.includes(liftId)) return null;
  const bwKg = bwLb / LB_PER_KG;
  const limits = Object.keys(STD.records.classes).filter(k => !k.endsWith('+')).map(Number).sort((a, b) => a - b);
  const cls = limits.find(c => bwKg <= c);
  const key = cls ? String(cls) : `${limits[limits.length - 1]}+`;
  return { cls: `${key} kg`, kg: STD.records.classes[key][liftId], lb: STD.records.classes[key][liftId] * LB_PER_KG };
}

// Rank for a linked exercise from its logged sets (weights in the app's unit).
// Returns null without a linked lift or bodyweight. best/next amounts are in lb.
export function rankFor(liftId, sets, unit, bodyweight) {
  const lift = liftById(liftId);
  if (!lift || !(bodyweight > 0)) return null;
  const bwLb = toLb(bodyweight, unit);
  let best = null;
  for (const s of sets) {
    const e = e1rm(s.reps, toLb(s.weight, unit), lift, bwLb);
    if (e !== null && (best === null || e > best)) best = e;
  }
  const rec = record(lift.id, bwLb);
  if (best === null) return { lift, best: null, rec };
  const th = thresholds(lift, bwLb);
  let index = 0;
  for (let i = 1; i < th.length; i++) if (best >= th[i]) index = i;
  const next = index < th.length - 1 ? { name: RANKS[index + 1], lb: th[index + 1] - best } : null;
  return { lift, best, index, name: RANKS[index], next, rec };
}
