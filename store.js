// All app data and the rules that change it. Saved to localStorage after every change.

import { matchLift, matchLiftExact, liftById, aliasLift } from './ranks.js';

const KEY = 'wt-data';
export const PRESET_MUSCLES = ['chest', 'back', 'shoulders', 'side delts', 'rear delts', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'calves', 'abs'];

const newSplit = name => ({ id: uid(), name, days: [], nextDayId: null });

function blank() {
  const split = newSplit('My split');
  return { version: 2, matchVersion: 3, bodyweight: null, sex: null, goodBoy: true, sound: true, customMuscles: [], splits: [split], activeSplitId: split.id, exercises: [], workouts: [] };
}

// Loaded at the bottom of this file, once every helper is defined.
export let state;

// The saved text this window last read or wrote. If localStorage holds something else, another
// window (a second tab, or the installed app) saved since then.
let lastRaw = null;

function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return blank();
  try {
    const data = JSON.parse(raw);
    if (data.version !== 2) localStorage.setItem(`${KEY}-v${data.version}-backup`, raw); // keep pre-upgrade copy
    else if ('unit' in data) localStorage.setItem(`${KEY}-before-lb-only-backup`, raw);
    const s = normalize(data);
    lastRaw = JSON.stringify(s);
    localStorage.setItem(KEY, lastRaw);
    return s;
  } catch {
    localStorage.setItem(`${KEY}-unreadable`, raw); // never overwrite data we couldn't read
    return blank();
  }
}

// Goes up on every save, so screens can tell their data changed (app.js redraws other pages).
export let rev = 0;

export function save() {
  rev++;
  lastRaw = JSON.stringify(state);
  localStorage.setItem(KEY, lastRaw);
}

// Picks up data another window saved, so this one never shows, or saves over, an old copy.
// Returns true when the data changed. Nothing is written back.
export function syncFromStorage() {
  const raw = localStorage.getItem(KEY);
  if (raw === null || raw === lastRaw) return false;
  try {
    state = normalize(JSON.parse(raw));
  } catch {
    return false;   // unreadable: keep what this window has
  }
  lastRaw = raw;
  rev++;
  return true;
}

// ---------- helpers ----------

export function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => ymd(new Date());
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const allMuscles = () => [...PRESET_MUSCLES, ...state.customMuscles];
export const getWorkout = id => state.workouts.find(w => w.id === id);
export const workoutOn = date => state.workouts.find(w => w.date === date);
const byDate = (list = state.workouts) => [...list].sort((a, b) => a.date.localeCompare(b.date));
const findEx = (wid, eid) => getWorkout(wid)?.exercises.find(e => e.id === eid);

// ---------- splits ----------

export const activeSplit = () => state.splits.find(s => s.id === state.activeSplitId) || state.splits[0];

export function addSplit(name) {
  const split = newSplit(name || `Split ${state.splits.length + 1}`);
  state.splits.push(split);
  state.activeSplitId = split.id;
  save();
}

export function switchSplit(id) {
  if (state.splits.some(s => s.id === id)) { state.activeSplitId = id; save(); }
}

export function renameSplit(id, name) {
  const split = state.splits.find(s => s.id === id);
  if (split && name) { split.name = name; save(); }
}

// Removes only the split's days. Logged workouts and saved exercises are kept.
export function deleteSplit(id) {
  if (state.splits.length < 2) return;
  state.splits = state.splits.filter(s => s.id !== id);
  if (!state.splits.some(s => s.id === state.activeSplitId)) state.activeSplitId = state.splits[0].id;
  save();
}

// ---------- days of the active split / up next ----------

// The saved pointer: used only when the split has no finished workout whose day is still in it.
const pointerDay = split => split.days.find(d => d.id === split.nextDayId) || split.days[0] || null;

const latestFinishedIn = split =>
  state.workouts.reduce((a, w) => (w.splitId === split.id && isFinished(w) && (!a || w.date > a.date) ? w : a), null);

// Up next follows the split's order: the day right after the one in this split's most recently
// finished workout, so moving days around changes what's next straight away. A day picked by hand
// (`pick`) comes first, until another workout in this split is finished (or that one is deleted).
export function upNext(split = activeSplit()) {
  const last = latestFinishedIn(split);
  const picked = split.pick && split.pick.after === (last?.id ?? null) && split.days.find(d => d.id === split.pick.dayId);
  if (picked) return picked;
  const i = last ? split.days.findIndex(d => d.id === last.dayId) : -1;
  return i >= 0 ? split.days[(i + 1) % split.days.length] : pointerDay(split);
}

// Make a day of the active split up next by hand. Ending the next workout clears it.
export function setUpNext(dayId) {
  const split = activeSplit();
  if (!split.days.some(d => d.id === dayId)) return;
  split.pick = { dayId, after: latestFinishedIn(split)?.id ?? null };
  save();
}

// Workouts saved before "End workout" existed have no `finished` field: they count as finished.
export const isFinished = w => w.finished !== false;
// No finished workout other than `w` is dated after it.
const isLatestFinished = w => !state.workouts.some(x => x !== w && isFinished(x) && x.date > w.date);

// Starts a workout. The split moves on only when it is ended (endWorkout).
export function confirmWorkout(date, dayId) {
  const split = activeSplit(), day = split.days.find(d => d.id === dayId);
  if (!day || workoutOn(date) || date > today()) return null;
  // Snapshot the day so later split edits never change this workout.
  // Bodyweight is saved with the workout so later changes don't alter its totals.
  const w = { id: uid(), date, splitId: split.id, dayId, dayName: day.name, muscles: [...day.muscles], bodyweight: state.bodyweight, exercises: [], finished: false };
  state.workouts.push(w);
  save();
  return w;
}

// Marks the workout finished and, if it's the latest one, makes the day after it up next in its
// own split. Ending an already finished workout does nothing, so it can never skip a day.
export function endWorkout(id) {
  const w = getWorkout(id);
  if (!w || isFinished(w)) return false;
  w.finished = true;
  const split = state.splits.find(s => s.id === w.splitId), i = split ? split.days.findIndex(d => d.id === w.dayId) : -1;
  if (i >= 0 && isLatestFinished(w)) split.nextDayId = split.days[(i + 1) % split.days.length].id;
  save();
  return true;
}

export function deleteWorkout(id) {
  const w = getWorkout(id);
  if (!w) return;
  // Only a finished workout moved the split on, so only that one moves it back.
  const wasLatest = isFinished(w) && isLatestFinished(w);
  state.workouts = state.workouts.filter(x => x !== w);
  const split = state.splits.find(s => s.id === w.splitId);
  if (wasLatest && split?.days.some(d => d.id === w.dayId)) split.nextDayId = w.dayId;
  save();
}

// Summary of one workout: total weight lifted (weight × reps, added up) and its top 3 lifts.
// A lift is each exercise's best set by estimated 1RM (Epley, as in ranks.js, every rep count).
export function workoutSummary(w) {
  const est = s => (s.reps === 1 ? s.weight : s.weight * (1 + s.reps / 30));
  const total = w.exercises.reduce((sum, e) => sum + e.sets.reduce((t, s) => t + (s.weight || 0) * s.reps, 0), 0);
  const top = w.exercises.filter(e => e.sets.length).map((e, order) => {
    const set = e.sets.reduce((b, s) => (est(s) > est(b) || (est(s) === est(b) && s.weight > b.weight) ? s : b));
    return { name: e.name, set, e1rm: est(set), order };
  }).sort((a, b) => b.e1rm - a.e1rm || b.set.weight - a.set.weight || a.order - b.order).slice(0, 3);
  return { total, top };
}

const findDay = id => activeSplit().days.find(d => d.id === id);

export function addDay() {
  const split = activeSplit();
  split.days.push({ id: uid(), name: `Day ${split.days.length + 1}`, muscles: [] });
  if (!split.days.some(d => d.id === split.nextDayId)) split.nextDayId = split.days[0].id;
  save();
}

export function renameDay(id, name) {
  const day = findDay(id);
  if (day && name) { day.name = name; save(); }
}

export function toggleDayMuscle(id, muscle) {
  const day = findDay(id);
  if (!day) return;
  const adding = !day.muscles.includes(muscle);
  day.muscles = adding ? [...day.muscles, muscle] : day.muscles.filter(m => m !== muscle);
  // Workouts of this day that aren't ended yet, and today's even if ended, follow the change.
  // A group that already has exercises in the workout is never taken out; earlier ended
  // workouts never change.
  const day0 = today();
  state.workouts.forEach(w => {
    if (w.dayId !== id || (isFinished(w) && w.date !== day0)) return;
    if (adding) { if (!w.muscles.includes(muscle)) w.muscles.push(muscle); }
    else if (!w.exercises.some(e => e.muscle === muscle)) w.muscles = w.muscles.filter(m => m !== muscle);
  });
  save();
}

export function moveDay(id, dir) {
  const days = activeSplit().days, i = days.findIndex(d => d.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= days.length) return;
  [days[i], days[j]] = [days[j], days[i]];
  save();
}

export function deleteDay(id) {
  const split = activeSplit(), i = split.days.findIndex(d => d.id === id);
  if (i < 0) return;
  const wasNext = upNext(split)?.id === id;
  split.days.splice(i, 1);
  if (wasNext) split.nextDayId = split.days.length ? split.days[i % split.days.length].id : null;
  save();
}

export function addCustomMuscle(name) {
  const m = name.trim().toLowerCase();
  if (!m || allMuscles().includes(m)) return;
  state.customMuscles.push(m);
  save();
}

export function removeCustomMuscle(name) {
  state.customMuscles = state.customMuscles.filter(m => m !== name);
  state.splits.forEach(s => s.days.forEach(d => { d.muscles = d.muscles.filter(m => m !== name); }));
  save();
}

// ---------- saved exercises (shared by all splits) ----------

export const savedFor = muscle =>
  state.exercises.filter(x => x.muscle === muscle).sort((a, b) => a.name.localeCompare(b.name));

function remember(muscle, name, liftId) {
  if (!state.exercises.some(x => x.muscle === muscle && same(x.name, name))) {
    state.exercises.push({ id: uid(), name: name.trim(), muscle, liftId: liftId !== undefined ? liftId : matchLift(name) });
  }
}

// Muscle group of another exercise (saved or only logged) in a different group that already
// uses this name, or null. Progress groups history by name, so such a rename would mix them.
export function nameTakenElsewhere(id, name) {
  const ex = state.exercises.find(x => x.id === id);
  if (!ex) return null;
  const hit = state.exercises.find(x => x.muscle !== ex.muscle && same(x.name, name))
    || state.workouts.flatMap(w => w.exercises).find(e => e.muscle !== ex.muscle && same(e.name, name));
  return hit ? hit.muscle : null;
}

// Renames the saved exercise and the same exercise in every logged workout.
// Refuses a name used in another muscle group (the screen explains why first).
export function renameSaved(id, newName) {
  const ex = state.exercises.find(x => x.id === id);
  newName = newName.trim();
  if (!ex || !newName || nameTakenElsewhere(id, newName)) return;
  // Merging into an existing saved exercise keeps that exercise's spelling everywhere.
  const target = state.exercises.find(x => x !== ex && x.muscle === ex.muscle && same(x.name, newName));
  if (target) newName = target.name;
  state.workouts.forEach(w => w.exercises.forEach(e => {
    if (e.muscle === ex.muscle && same(e.name, ex.name)) e.name = newName;
  }));
  moveGoal(ex.name, newName);
  if (target) {
    state.exercises = state.exercises.filter(x => x !== ex);
  } else {
    ex.name = newName;
  }
  save();
}

// ---------- 1RM goals ----------
// Optional `goals: { "<lowercase name>": { lb } }`, only present once a goal is set. For pull-ups
// and dips `lb` is added weight. Goals follow the exercise name, like Progress does.

const goalKey = name => name.trim().toLowerCase();
export const goalFor = name => (name && state.goals?.[goalKey(name)]?.lb) || null;
export function setGoal(name, lb) {
  if (!name || !(Number.isFinite(lb) && lb > 0)) return false;
  state.goals = { ...state.goals, [goalKey(name)]: { lb } };
  save();
  return true;
}
export function removeGoal(name) {
  if (!state.goals) return;
  delete state.goals[goalKey(name)];
  if (!Object.keys(state.goals).length) delete state.goals;
  save();
}
// A rename carries the goal along; if the new name already has a goal (a merge), that one stays.
function moveGoal(from, to) {
  const a = goalKey(from), b = goalKey(to);
  if (!state.goals?.[a] || a === b) return;
  if (!state.goals[b]) state.goals[b] = state.goals[a];
  delete state.goals[a];
}

// Removes it from the saved list only. Logged workouts are kept.
export function deleteSaved(id) {
  state.exercises = state.exercises.filter(x => x.id !== id);
  save();
}

// Link a saved exercise to a lift in strength-standards.json (null = not ranked).
export function linkSaved(id, liftId) {
  const ex = state.exercises.find(x => x.id === id);
  if (ex) { ex.liftId = liftId || null; save(); }
}

// Every logged set of a saved exercise (same muscle group and name), across all workouts, with
// its workout's bodyweight (bw) and date: ranks judge each set at the bodyweight it was logged with.
export const setsFor = (muscle, name) => state.workouts.flatMap(w =>
  w.exercises.filter(e => e.muscle === muscle && same(e.name, name))
    .flatMap(e => e.sets.map(s => ({ ...s, bw: w.bodyweight, date: w.date }))));

// ---------- exercises & sets in a workout ----------

// liftId: the rank lift a preset is linked to (null = none); omitted, it is matched by name.
export function addExercise(wid, muscle, name, liftId) {
  const w = getWorkout(wid);
  if (!w || !name.trim()) return;
  w.exercises.push({ id: uid(), name: name.trim(), muscle, sets: [] });
  remember(muscle, name, liftId);
  save();
}

export function deleteExercise(wid, eid) {
  const w = getWorkout(wid);
  if (w) { w.exercises = w.exercises.filter(e => e.id !== eid); save(); }
}

// Last line of defence: the screens validate first and show the error.
const validReps = r => Number.isInteger(r) && r >= 1;
const validWeight = w => Number.isFinite(w) && w >= 0;

export function addSet(wid, eid, reps, weight) {
  const ex = findEx(wid, eid);
  if (!ex || !validReps(reps) || !validWeight(weight)) return false;
  ex.sets.push({ reps, weight });
  save();
  return true;
}

export function updateSet(wid, eid, i, field, value) {
  const set = findEx(wid, eid)?.sets[i];
  if (!set || !(field === 'reps' ? validReps(value) : field === 'weight' && validWeight(value))) return false;
  set[field] = value;
  save();
  return true;
}

export function deleteSet(wid, eid, i) {
  findEx(wid, eid)?.sets.splice(i, 1);
  save();
}

// Most recent workout before `beforeDate` that has sets for this exercise name.
export function lastTime(name, beforeDate) {
  if (!name.trim()) return null;
  for (const w of byDate().reverse()) {
    if (w.date >= beforeDate) continue;
    const sets = w.exercises.filter(e => same(e.name, name)).flatMap(e => e.sets);
    if (sets.length) return { date: w.date, sets };
  }
  return null;
}

// Unique logged exercise names (case-insensitive), using the most recent spelling.
export function exerciseNames() {
  const map = new Map();
  byDate().forEach(w => w.exercises.forEach(e => map.set(e.name.toLowerCase(), e.name)));
  return [...map.values()].sort((a, b) => a.localeCompare(b));
}

// ---------- progress ----------

// The lift a logged exercise is linked to, via its saved exercise (muscle + name).
export const liftFor = e => liftById(state.exercises.find(x => x.muscle === e.muscle && same(x.name, e.name))?.liftId);

// Weight moved by one set: pull ups/dips add the workout's bodyweight; dumbbell lifts count both dumbbells.
export function setVolume(set, lift, bodyweight) {
  if (lift?.load === 'added_to_bodyweight') return ((bodyweight || 0) + set.weight) * set.reps;
  if (lift?.load === 'per_dumbbell') return set.weight * 2 * set.reps;
  return set.weight * set.reps;
}

const exerciseVolume = (e, w) => {
  const lift = liftFor(e);
  return e.sets.reduce((sum, s) => sum + setVolume(s, lift, w.bodyweight), 0);
};
export const workoutVolume = w => w.exercises.reduce((sum, e) => sum + exerciseVolume(e, w), 0);
export const totalLifted = () => state.workouts.reduce((sum, w) => sum + workoutVolume(w), 0);

// One point per workout: heaviest weight ('max') or weight moved ('volume').
export function series(name, metric) {
  return byDate().flatMap(w => {
    const exs = w.exercises.filter(e => same(e.name, name));
    const sets = exs.flatMap(e => e.sets);
    if (!sets.length) return [];
    const value = metric === 'max' ? Math.max(...sets.map(s => s.weight)) : exs.reduce((sum, e) => sum + exerciseVolume(e, w), 0);
    return [{ date: w.date, value }];
  });
}

// ---------- settings, backup ----------

// Workouts logged before any bodyweight was set take the first one entered; others keep theirs.
export function setBodyweight(value) {
  state.bodyweight = value > 0 ? value : null;
  if (state.bodyweight) state.workouts.forEach(w => { if (w.bodyweight == null) w.bodyweight = state.bodyweight; });
  save();
}

// Fixes one workout's bodyweight (e.g. a typo). Only that workout's sets are judged again.
export function setWorkoutBodyweight(id, value) {
  const w = getWorkout(id);
  if (!w || !(Number.isFinite(value) && value > 0)) return false;
  w.bodyweight = value;
  save();
  return true;
}

// "Good Boy" text on rank-ups and 1RM PRs (Settings switch).
export const goodBoyOn = () => state.goodBoy !== false;
export function setGoodBoy(on) {
  state.goodBoy = !!on;
  save();
}

// Level-up sound on rank-ups (Settings switch; off = muted).
export const soundOn = () => state.sound !== false;
export function setSound(on) {
  state.sound = !!on;
  save();
}

// Sex for the "Where you rank" card: 'male', 'female' or null (not set; there is no default).
const cleanSex = v => (v === 'male' || v === 'female' ? v : null);
export function setSex(v) {
  state.sex = cleanSex(v);
  save();
}

export const exportJSON = () => JSON.stringify(state, null, 2);

// Checks a backup without changing anything; throws if it isn't valid.
export const checkBackup = text => normalize(JSON.parse(text));

export function importJSON(text) {
  // Workouts in the backup with no bodyweight take the backup's, else the one saved before importing.
  // A backup from before the Sex setting keeps the sex saved before importing.
  state = normalize(JSON.parse(text), state.bodyweight, state.sex); // throws if invalid
  save();
}

// ---------- validation & migration ----------

const validDays = days => Array.isArray(days) && days.every(x => x && x.id && typeof x.name === 'string' && Array.isArray(x.muscles));
const validWorkouts = ws => Array.isArray(ws) && ws.every(w => w && w.id && /^\d{4}-\d{2}-\d{2}$/.test(w.date)
  && Array.isArray(w.muscles) && Array.isArray(w.exercises)
  && w.exercises.every(e => e && typeof e.name === 'string' && Array.isArray(e.sets)));

// Builds the saved-exercise list from history: one per name + muscle group.
function libraryFrom(workouts) {
  const map = new Map();
  byDate(workouts).forEach(w => w.exercises.forEach(e => {
    const key = `${e.muscle}|${e.name.trim().toLowerCase()}`;
    map.set(key, { id: map.get(key)?.id || uid(), name: e.name.trim(), muscle: e.muscle });
  }));
  return [...map.values()];
}

// v1 had a single split. It becomes "My split"; nothing is dropped.
function migrateV1(d) {
  if (!validDays(d.split) || !validWorkouts(d.workouts)) throw new Error('Not a valid workout backup');
  const split = { id: uid(), name: 'My split', days: d.split, nextDayId: d.nextDayId ?? null };
  const workouts = d.workouts.map(w => ({ ...w, splitId: split.id }));
  return { version: 2, customMuscles: d.customMuscles, splits: [split], activeSplitId: split.id,
    exercises: libraryFrom(workouts), workouts };
}

// { goals } with only valid entries, or {} (no field) when there are none.
function cleanGoals(g) {
  if (!g || typeof g !== 'object' || Array.isArray(g)) return {};
  const goals = {};
  for (const [k, v] of Object.entries(g)) {
    if (k.trim() && Number.isFinite(v?.lb) && v.lb > 0) goals[k.trim().toLowerCase()] = { lb: v.lb };
  }
  return Object.keys(goals).length ? { goals } : {};
}

// One-time repair (finishVersion 1): a split whose latest logged workout is still its "up next"
// day didn't move on, so the day after it becomes up next. Workouts aren't touched.
function moveStuckSplits(splits, workouts) {
  return splits.map(s => {
    const latest = workouts.filter(w => w.splitId === s.id).reduce((a, w) => (!a || w.date > a.date ? w : a), null);
    const i = latest ? s.days.findIndex(x => x.id === latest.dayId) : -1;
    if (i < 0 || pointerDay(s)?.id !== latest.dayId) return s;
    return { ...s, nextDayId: s.days[(i + 1) % s.days.length].id };
  });
}

function normalize(d, fallbackBw = null, fallbackSex = null) {
  if (d && d.version === 1) d = migrateV1(d);
  const ok = d && d.version === 2 && Array.isArray(d.splits) && d.splits.length > 0
    && d.splits.every(s => s && s.id && typeof s.name === 'string' && validDays(s.days))
    && validWorkouts(d.workouts)
    && Array.isArray(d.exercises) && d.exercises.every(x => x && x.id && typeof x.name === 'string' && x.muscle);
  if (!ok) throw new Error('Not a valid workout backup');
  const { unit, goals: _goals, ...rest } = d; // lb only now (logged numbers kept as they are); goals are checked below
  const bodyweight = d.bodyweight > 0 ? d.bodyweight : null;
  const standardsLoaded = matchLift('') !== undefined;
  // One-time relink with the looser name matcher. A null that the old exact matcher would
  // have linked means the user picked "Not ranked", so it's left alone.
  const relink = standardsLoaded && !(d.matchVersion >= 2);
  // One-time (v3): "Overhead Press", "Barbell Row" and "Leg Press" weren't matched before, so an
  // unlinked one is linked to its lift. Ones linked to some other lift are left alone.
  const relinkAliases = standardsLoaded && !(d.matchVersion >= 3);
  return {
    ...rest,
    matchVersion: standardsLoaded ? 3 : d.matchVersion,
    bodyweight,
    // Sex: absent in older data and backups (not set).
    sex: cleanSex(d.sex) ?? cleanSex(fallbackSex),
    exercises: d.exercises.map(x => {
      if (x.liftId === undefined) return { ...x, liftId: matchLift(x.name) };
      if (relink && x.liftId === null && matchLiftExact(x.name) === null && matchLift(x.name)) return { ...x, liftId: matchLift(x.name) };
      if (relinkAliases && x.liftId === null && aliasLift(x.name) && liftById(aliasLift(x.name))) return { ...x, liftId: aliasLift(x.name) };
      return x;
    }),
    // A workout with no bodyweight takes the saved one (or, importing, the one saved before) and
    // keeps it from then on. Ones that have a bodyweight never change here.
    // An unfinished workout, or today's, also gets any group its split day has that it lacks
    // (catch-up for split changes made before they reached workouts). Only adds; earlier ended
    // workouts are untouched.
    workouts: d.workouts.map(w => (w.bodyweight > 0 ? w : { ...w, bodyweight: bodyweight ?? (fallbackBw > 0 ? fallbackBw : null) })).map(w => {
      if (w.finished !== false && w.date !== today()) return w;
      const day = d.splits.flatMap(s => s.days).find(x => x.id === w.dayId);
      const missing = day ? day.muscles.filter(m => !w.muscles.includes(m)) : [];
      return missing.length ? { ...w, muscles: [...w.muscles, ...missing] } : w;
    }),
    // A custom group with a built-in name (Forearms, Side Delts and Rear Delts became built-in) is
    // merged: it's dropped from the custom list. Days, saved exercises and workouts already use
    // that same name, so nothing else changes.
    customMuscles: (Array.isArray(d.customMuscles) ? d.customMuscles : []).filter(m => !PRESET_MUSCLES.includes(m)),
    // 1RM goals are optional: absent in older data, and a malformed entry is dropped on its own.
    ...cleanGoals(d.goals),
    splits: d.finishVersion >= 1 ? d.splits : moveStuckSplits(d.splits, d.workouts),
    finishVersion: 1,
    // "Good Boy" switch: on unless turned off, so older data and backups come in with it on.
    goodBoy: d.goodBoy !== false,
    // Rank-up sound switch: on unless turned off (muted), like Good Boy.
    sound: d.sound !== false,
    activeSplitId: d.splits.some(s => s.id === d.activeSplitId) ? d.activeSplitId : d.splits[0].id,
  };
}

state = load();
