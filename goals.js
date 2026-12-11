// 1RM goals: progress, status and the weights that would reach a goal. No UI.
// Estimates use the same maths as the ranks: R.e1rm with each set's own workout bodyweight, so
// changing your bodyweight in Settings never changes them. Only the "To get there" weights use your
// saved bodyweight: they plan a future set, and a new workout starts with it. For pull-ups and dips
// the goal, estimates and weights are all added weight.
import * as S from './store.js';
import * as R from './ranks.js';

export const GOAL_REPS = [1, 3, 5, 8];
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
// Exercises not linked to a lift get the plain estimate (weight × (1 + reps/30), up to 12 reps).
const PLAIN = { id: '', name: '', load: 'plain' };

export function liftForName(name) {
  const linked = S.state.exercises.find(x => x.liftId && R.liftById(x.liftId) && same(x.name, name));
  return linked ? R.liftById(linked.liftId) : PLAIN;
}
export const isAdded = lift => lift.load === 'added_to_bodyweight';
const bodyweight = () => S.state.bodyweight;

// Estimated 1RM of one set at its workout's bodyweight (bw), or null if it doesn't count
// (or bodyweight is needed and that workout has none).
function estimate(set, lift, bw) {
  if (isAdded(lift) && !(bw > 0)) return null;
  return R.e1rm(set.reps, set.weight || 0, lift, bw);
}

// Workouts oldest first, with this exercise's sets.
function sessions(name) {
  return [...S.state.workouts].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map(w => ({ date: w.date, bw: w.bodyweight, sets: w.exercises.filter(e => same(e.name, name)).flatMap(e => e.sets) }))
    .filter(x => x.sets.length);
}

// Best estimated 1RM per workout: points for the Est. 1RM graph.
export function e1rmSeries(name) {
  const lift = liftForName(name);
  return sessions(name).flatMap(({ date, bw, sets }) => {
    const vals = sets.map(s => estimate(s, lift, bw)).filter(v => v !== null);
    return vals.length ? [{ date, value: Math.max(...vals) }] : [];
  });
}

export function bestEstimate(name) {
  const vals = e1rmSeries(name).map(p => p.value);
  return vals.length ? Math.max(...vals) : null;
}

// Weight for `reps` that reaches `goal`, rounded up to the next 5 lb. The rounding allows for
// floating-point noise (275 / 1.1 is 249.99… or 250.00…1 and must give 250, not 255), then
// checks the answer really reaches the goal.
export function weightFor(goal, reps, lift) {
  const bw = bodyweight();
  if (isAdded(lift) && !(bw > 0)) return null;
  const raw = reps === 1 ? goal
    : isAdded(lift) ? (goal + bw) / (1 + reps / 30) - bw : goal / (1 + reps / 30);
  let w = Math.max(0, Math.ceil(raw / 5 - 1e-9) * 5);
  while ((R.e1rm(reps, w, lift, bw) ?? -Infinity) < goal - 1e-9) w += 5;
  return w;
}

// Everything the screens show about a goal, or null when there isn't one.
// state: 'reached' (a logged set at or above the goal weight), 'ready' (only the estimate is
// there), or 'progress'.
export function goalStatus(name) {
  const goal = S.goalFor(name);
  if (!goal) return null;
  const lift = liftForName(name), added = isAdded(lift);
  const needsBw = added && !(bodyweight() > 0);
  let hit = null;
  for (const { date, sets } of sessions(name)) {
    const s = sets.find(x => x.reps >= 1 && (x.weight || 0) >= goal);
    if (s) { hit = { date, reps: s.reps, weight: s.weight || 0 }; break; }
  }
  const best = bestEstimate(name);
  const state = hit ? 'reached' : best !== null && best >= goal - 1e-9 ? 'ready' : 'progress';
  return {
    goal, lift, added, needsBw, best, hit, state,
    pct: hit ? 100 : best === null ? 0 : Math.max(0, Math.min(100, (best / goal) * 100)),
    left: best === null ? goal : Math.max(0, goal - best),
    reps: GOAL_REPS.map(r => [r, weightFor(goal, r, lift)]),
  };
}
