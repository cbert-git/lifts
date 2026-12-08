// All app data and the rules that change it. Saved to localStorage after every change.

import { matchLift } from './ranks.js';

const KEY = 'wt-data';
export const PRESET_MUSCLES = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'hamstrings', 'glutes', 'calves', 'abs'];

const newSplit = name => ({ id: uid(), name, days: [], nextDayId: null });

function blank() {
  const split = newSplit('My split');
  return { version: 2, unit: 'kg', bodyweight: null, customMuscles: [], splits: [split], activeSplitId: split.id, exercises: [], workouts: [] };
}

// Loaded at the bottom of this file, once every helper is defined.
export let state;

function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return blank();
  try {
    const data = JSON.parse(raw);
    if (data.version !== 2) localStorage.setItem(`${KEY}-v${data.version}-backup`, raw); // keep pre-upgrade copy
    const s = normalize(data);
    localStorage.setItem(KEY, JSON.stringify(s));
    return s;
  } catch {
    localStorage.setItem(`${KEY}-unreadable`, raw); // never overwrite data we couldn't read
    return blank();
  }
}

export function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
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
const latestDate = () => state.workouts.reduce((max, w) => (w.date > max ? w.date : max), '');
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

export function upNext(split = activeSplit()) {
  return split.days.find(d => d.id === split.nextDayId) || split.days[0] || null;
}

export function confirmWorkout(date, dayId) {
  const split = activeSplit(), day = split.days.find(d => d.id === dayId);
  if (!day || workoutOn(date) || date > today()) return null;
  const isLatest = date > latestDate();
  // Snapshot the day so later split edits never change this workout.
  const w = { id: uid(), date, splitId: split.id, dayId, dayName: day.name, muscles: [...day.muscles], exercises: [] };
  state.workouts.push(w);
  if (isLatest) split.nextDayId = split.days[(split.days.indexOf(day) + 1) % split.days.length].id;
  save();
  return w;
}

export function deleteWorkout(id) {
  const w = getWorkout(id);
  if (!w) return;
  const wasLatest = w.date === latestDate();
  state.workouts = state.workouts.filter(x => x !== w);
  const split = state.splits.find(s => s.id === w.splitId);
  if (wasLatest && split?.days.some(d => d.id === w.dayId)) split.nextDayId = w.dayId;
  save();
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
  day.muscles = day.muscles.includes(muscle) ? day.muscles.filter(m => m !== muscle) : [...day.muscles, muscle];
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

function remember(muscle, name) {
  if (!state.exercises.some(x => x.muscle === muscle && same(x.name, name))) {
    state.exercises.push({ id: uid(), name: name.trim(), muscle, liftId: matchLift(name) });
  }
}

// Renames the saved exercise and the same exercise in every logged workout.
export function renameSaved(id, newName) {
  const ex = state.exercises.find(x => x.id === id);
  newName = newName.trim();
  if (!ex || !newName) return;
  state.workouts.forEach(w => w.exercises.forEach(e => {
    if (e.muscle === ex.muscle && same(e.name, ex.name)) e.name = newName;
  }));
  // Merge into an existing saved exercise with the new name, if any.
  if (state.exercises.some(x => x !== ex && x.muscle === ex.muscle && same(x.name, newName))) {
    state.exercises = state.exercises.filter(x => x !== ex);
  } else {
    ex.name = newName;
  }
  save();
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

// Every logged set of a saved exercise (same muscle group and name), across all workouts.
export const setsFor = (muscle, name) => state.workouts.flatMap(w =>
  w.exercises.filter(e => e.muscle === muscle && same(e.name, name)).flatMap(e => e.sets));

// ---------- exercises & sets in a workout ----------

export function addExercise(wid, muscle, name) {
  const w = getWorkout(wid);
  if (!w || !name.trim()) return;
  w.exercises.push({ id: uid(), name: name.trim(), muscle, sets: [] });
  remember(muscle, name);
  save();
}

export function deleteExercise(wid, eid) {
  const w = getWorkout(wid);
  if (w) { w.exercises = w.exercises.filter(e => e.id !== eid); save(); }
}

export function addSet(wid, eid, reps, weight) {
  findEx(wid, eid)?.sets.push({ reps, weight });
  save();
}

export function updateSet(wid, eid, i, field, value) {
  const set = findEx(wid, eid)?.sets[i];
  if (set) { set[field] = value; save(); }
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

const volume = sets => sets.reduce((sum, s) => sum + s.weight * s.reps, 0);
export const workoutVolume = w => volume(w.exercises.flatMap(e => e.sets));
export const totalLifted = () => state.workouts.reduce((sum, w) => sum + workoutVolume(w), 0);

// One point per workout: heaviest weight ('max') or weight x reps added up ('volume').
export function series(name, metric) {
  return byDate().flatMap(w => {
    const sets = w.exercises.filter(e => same(e.name, name)).flatMap(e => e.sets);
    if (!sets.length) return [];
    const value = metric === 'max' ? Math.max(...sets.map(s => s.weight)) : volume(sets);
    return [{ date: w.date, value }];
  });
}

// ---------- settings, backup ----------

export function setBodyweight(value) {
  state.bodyweight = value > 0 ? value : null;
  save();
}

export function setUnit(unit) {
  state.unit = unit;
  save();
}

export const exportJSON = () => JSON.stringify(state, null, 2);

export function importJSON(text) {
  state = normalize(JSON.parse(text)); // throws if invalid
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
  return { version: 2, unit: d.unit, customMuscles: d.customMuscles, splits: [split], activeSplitId: split.id,
    exercises: libraryFrom(workouts), workouts };
}

function normalize(d) {
  if (d && d.version === 1) d = migrateV1(d);
  const ok = d && d.version === 2 && Array.isArray(d.splits) && d.splits.length > 0
    && d.splits.every(s => s && s.id && typeof s.name === 'string' && validDays(s.days))
    && validWorkouts(d.workouts)
    && Array.isArray(d.exercises) && d.exercises.every(x => x && x.id && typeof x.name === 'string' && x.muscle);
  if (!ok) throw new Error('Not a valid workout backup');
  return {
    ...d,
    unit: d.unit === 'lb' ? 'lb' : 'kg',
    bodyweight: d.bodyweight > 0 ? d.bodyweight : null,
    // Auto-link saved exercises that were never linked; null ("not ranked") is kept.
    exercises: d.exercises.map(x => (x.liftId === undefined ? { ...x, liftId: matchLift(x.name) } : x)),
    customMuscles: Array.isArray(d.customMuscles) ? d.customMuscles : [],
    activeSplitId: d.splits.some(s => s.id === d.activeSplitId) ? d.activeSplitId : d.splits[0].id,
  };
}

state = load();
