// Strength ranks from strength-standards.json. Pure maths, no UI.
// The app is lb only, like the file; only the IPF records (kg) are converted.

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

export const liftById = id => LIFTS.find(l => l.id === id);

// Name key for matching: lowercase, no "(…)" notes, letters/digits only, no trailing "s".
// "Shoulder Press" ≡ "Shoulder Press (barbell)", "Pull-ups" ≡ "pull up" ≡ "pullups".
export const nameKey = s => s.toLowerCase().replace(/\([^)]*\)/g, '').replace(/[^a-z0-9]/g, '').replace(/s$/, '');

// Common gym names for lifts the standards file names differently.
// Keys are nameKey()s, so "Presses" (key ...presse) is listed as well.
export const LIFT_ALIASES = {
  overheadpres: 'shoulder_press', overheadpresse: 'shoulder_press', barbellrow: 'bent_over_row', legpres: 'leg_press', legpresse: 'leg_press',
};

// Lift id whose name (or a common alias) matches, null if none,
// or undefined when the standards file couldn't load (so links aren't decided yet).
export function matchLift(name) {
  if (!STD) return undefined;
  const key = nameKey(name);
  if (!key) return null;
  return LIFTS.find(l => nameKey(l.name) === key)?.id || (liftById(LIFT_ALIASES[key]) ? LIFT_ALIASES[key] : null);
}
// The alias's lift id when the name is one of the aliases above, else null.
export const aliasLift = name => LIFT_ALIASES[nameKey(name)] || null;

// The original exact matcher, kept only to tell auto "no match" apart from a manual "Not ranked".
export function matchLiftExact(name) {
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

// Rank for a linked exercise from its logged sets (lb). Each entry is { reps, weight, bw, date }:
// a set with the bodyweight and date of the workout it was logged in. Every set is judged at its
// own workout's bodyweight; the lift's rank is the highest any set earned (ties: higher estimate).
// "next" and the IPF class come from that same set. Returns null without a linked lift, or when
// there are sets but none of their workouts has a bodyweight.
export function rankFor(liftId, entries) {
  const lift = liftById(liftId);
  if (!lift) return null;
  const withBw = entries.filter(s => s.bw > 0);
  if (!entries.length) return { lift, best: null, rec: null };
  if (!withBw.length) return null;
  let top = null;
  for (const s of withBw) {
    const e = e1rm(s.reps, s.weight, lift, s.bw);
    if (e === null) continue;
    const th = thresholds(lift, s.bw);
    let index = 0;
    for (let i = 1; i < th.length; i++) if (e >= th[i]) index = i;
    if (!top || index > top.index || (index === top.index && e > top.best)) top = { best: e, index, th, bw: s.bw };
  }
  if (!top) {
    const latest = withBw.reduce((a, s) => (!a || s.date > a.date ? s : a), null);
    return { lift, best: null, rec: record(lift.id, latest.bw) };
  }
  const { best, index, th, bw } = top;
  const next = index < th.length - 1 ? { name: RANKS[index + 1], lb: th[index + 1] - best } : null;
  return { lift, best, index, name: RANKS[index], next, rec: record(lift.id, bw) };
}
