// All app data and the rules that change it. Saved to localStorage after every change.

const KEY = 'wt-data';
export const PRESET_MUSCLES = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'hamstrings', 'glutes', 'calves', 'abs'];

const blank = () => ({ version: 1, unit: 'kg', customMuscles: [], split: [], nextDayId: null, workouts: [] });

export let state = load();

function load() {
  try {
    return normalize(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return blank();
  }
}

export function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
}

// ---------- helpers ----------

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => ymd(new Date());

export const allMuscles = () => [...PRESET_MUSCLES, ...state.customMuscles];
export const getWorkout = id => state.workouts.find(w => w.id === id);
export const workoutOn = date => state.workouts.find(w => w.date === date);
const byDate = () => [...state.workouts].sort((a, b) => a.date.localeCompare(b.date));
const latestDate = () => state.workouts.reduce((max, w) => (w.date > max ? w.date : max), '');
const findEx = (wid, eid) => getWorkout(wid)?.exercises.find(e => e.id === eid);

// ---------- split / up next ----------

export function upNext() {
  return state.split.find(d => d.id === state.nextDayId) || state.split[0] || null;
}

export function confirmWorkout(date, dayId) {
  const day = state.split.find(d => d.id === dayId);
  if (!day || workoutOn(date) || date > today()) return null;
  const isLatest = date > latestDate();
  // Snapshot the day so later split edits never change this workout.
  const w = { id: uid(), date, dayId, dayName: day.name, muscles: [...day.muscles], exercises: [] };
  state.workouts.push(w);
  if (isLatest) {
    const i = state.split.indexOf(day);
    state.nextDayId = state.split[(i + 1) % state.split.length].id;
  }
  save();
  return w;
}

export function deleteWorkout(id) {
  const w = getWorkout(id);
  if (!w) return;
  const wasLatest = w.date === latestDate();
  state.workouts = state.workouts.filter(x => x !== w);
  if (wasLatest && state.split.some(d => d.id === w.dayId)) state.nextDayId = w.dayId;
  save();
}

export function addDay() {
  const day = { id: uid(), name: `Day ${state.split.length + 1}`, muscles: [] };
  state.split.push(day);
  if (!state.split.some(d => d.id === state.nextDayId)) state.nextDayId = state.split[0].id;
  save();
}

export function renameDay(id, name) {
  const day = state.split.find(d => d.id === id);
  if (day && name) { day.name = name; save(); }
}

export function toggleDayMuscle(id, muscle) {
  const day = state.split.find(d => d.id === id);
  if (!day) return;
  day.muscles = day.muscles.includes(muscle) ? day.muscles.filter(m => m !== muscle) : [...day.muscles, muscle];
  save();
}

export function moveDay(id, dir) {
  const i = state.split.findIndex(d => d.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= state.split.length) return;
  [state.split[i], state.split[j]] = [state.split[j], state.split[i]];
  save();
}

export function deleteDay(id) {
  const i = state.split.findIndex(d => d.id === id);
  if (i < 0) return;
  const wasNext = upNext()?.id === id;
  state.split.splice(i, 1);
  if (wasNext) state.nextDayId = state.split.length ? state.split[i % state.split.length].id : null;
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
  state.split.forEach(d => { d.muscles = d.muscles.filter(m => m !== name); });
  save();
}

// ---------- exercises & sets ----------

export function addExercise(wid, muscle, name) {
  getWorkout(wid)?.exercises.push({ id: uid(), name: name.trim(), muscle, sets: [] });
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
  const key = name.trim().toLowerCase();
  if (!key) return null;
  for (const w of byDate().reverse()) {
    if (w.date >= beforeDate) continue;
    const sets = w.exercises.filter(e => e.name.toLowerCase() === key).flatMap(e => e.sets);
    if (sets.length) return { date: w.date, sets };
  }
  return null;
}

// Unique exercise names (case-insensitive), using the most recent spelling.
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
  const key = name.toLowerCase();
  return byDate().flatMap(w => {
    const sets = w.exercises.filter(e => e.name.toLowerCase() === key).flatMap(e => e.sets);
    if (!sets.length) return [];
    const value = metric === 'max' ? Math.max(...sets.map(s => s.weight)) : volume(sets);
    return [{ date: w.date, value }];
  });
}

// ---------- settings, backup ----------

export function setUnit(unit) {
  state.unit = unit;
  save();
}

export const exportJSON = () => JSON.stringify(state, null, 2);

export function importJSON(text) {
  state = normalize(JSON.parse(text)); // throws if invalid
  save();
}

function normalize(d) {
  const ok = d && d.version === 1 && Array.isArray(d.split) && Array.isArray(d.workouts)
    && d.split.every(x => x.id && typeof x.name === 'string' && Array.isArray(x.muscles))
    && d.workouts.every(w => w.id && /^\d{4}-\d{2}-\d{2}$/.test(w.date) && Array.isArray(w.exercises) && Array.isArray(w.muscles));
  if (!ok) throw new Error('Not a valid workout backup');
  return {
    ...blank(),
    ...d,
    unit: d.unit === 'lb' ? 'lb' : 'kg',
    customMuscles: Array.isArray(d.customMuscles) ? d.customMuscles : [],
  };
}
