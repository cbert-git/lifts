import * as S from './store.js';
import { lineChart } from './chart.js';
import * as R from './ranks.js';
import { badgeIcon } from './badges.js';
import { playRankUp, rankUpCatchUp } from './rankup.js';
import { icon } from './icons.js';
import { exerciseArt, drawingFor, drawingUrl, checkDrawings, exerciseKey } from './drawings.js';
import { PRESETS } from './presets.js';
import * as T from './theme.js';
import { openWheel } from './wheel.js';
import * as G from './goals.js';
import { playGoalReached, goalCatchUp } from './goalup.js';
import { playPR, prCatchUp } from './prup.js';
import { createPager } from './pager.js';
import * as P from './percentiles.js';

const $ = sel => document.querySelector(sel);

// The bottom-bar pages, in bar order. Each has its own panel (so it keeps its scroll position
// and typed text) and remembers its last route: Calendar's can be an open workout.
const TABS = ['', 'progress', 'split', 'settings'];
const pageEls = [...document.querySelectorAll('#pager .page')];
const views = pageEls.map(p => p.querySelector('.view'));
const navLinks = [...document.querySelectorAll('nav a')];
// The Calendar title shrinks to a slim bar once the page is scrolled (style.css h1.app-title).
// Only a class flip on a number check: no layout reads while scrolling.
pageEls[0].addEventListener('scroll', e => e.currentTarget.classList.toggle('scrolled', e.currentTarget.scrollTop > 8), { passive: true });
// No zoom anywhere. iPhone Safari ignores user-scalable=no in the viewport tag, so its pinch
// gestures are cancelled here too (no touchmove listener: that would make every scroll wait
// for the page). style.css also sets touch-action: pan-x pan-y, which still allows scrolling and swiping.
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(type, e => e.preventDefault(), { passive: false });
}
const tabOf = hash => { const p = (hash || '').split('/')[1] || ''; return TABS.includes(p) ? p : ''; };
const routes = Object.fromEntries(TABS.map(t => [t, t ? `#/${t}` : '#/']));
let cur = TABS.indexOf(tabOf(location.hash));
routes[TABS[cur]] = location.hash || '#/';
// A page is out of date when saved data, the theme or the date changed since it was drawn, or it
// shows another route. Screen-only changes (a picked day, a graph tab) redraw only their own page.
let dayGen = 0;
const stamp = () => `${S.rev}.${T.rev}.${dayGen}`;
const shown = TABS.map(() => ({ stamp: null, route: null }));
const isStale = i => shown[i].stamp !== stamp() || shown[i].route !== routes[TABS[i]];

// Calendar view choice, remembered on this device (separate from workout data and backups).
const UI_KEY = 'wt-ui';
// A view saved before Custom was removed ('custom') falls back to Month.
const CAL_VIEWS = ['day', 'week', 'month'];
function loadPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(UI_KEY)) || {};
    return { view: CAL_VIEWS.includes(p.view) ? p.view : 'month' };
  } catch {
    return { view: 'month' };
  }
}
const savePrefs = () => localStorage.setItem(UI_KEY, JSON.stringify({ view: ui.view }));

// Screen-only state. The selected date always starts at today.
// `selected` is the tapped day shown under the grid; it starts at today.
const ui = { anchor: startOfDay(new Date()), ...loadPrefs(), selected: S.today(), logDate: null, adding: null, exercise: null, metric: 'max', asking: false,
  goalEdit: null, goalPrefill: null, openGoal: null, rankLift: null };

// ---------- formatting ----------

function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const startOfWeek = d => addDays(d, -((d.getDay() + 6) % 7)); // Monday
// Date and number formats are built once: toLocaleDateString/toLocaleString build a new one on
// every call (~0.3 ms each), which added up to tens of ms per page. Same output.
const dateFormats = new Map();
function dateText(d, opts) {
  const key = JSON.stringify(opts);
  let f = dateFormats.get(key);
  if (!f) dateFormats.set(key, f = new Intl.DateTimeFormat(undefined, opts));
  return f.format(d);
}
const numberFormat = new Intl.NumberFormat();
const shortDate = d => dateText(d, { month: 'short', day: 'numeric' });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => numberFormat.format(Math.round(n * 100) / 100);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
// Short dates ("Oct 29") add the year when it isn't this year ("Dec 31, 2025").
function niceDate(ymd, opts) {
  const [y, m, d] = ymd.split('-').map(Number);
  opts ??= { month: 'short', day: 'numeric', ...(y !== new Date().getFullYear() && { year: 'numeric' }) };
  return dateText(new Date(y, m - 1, d), opts);
}
const setText = s => `${s.reps}×${s.weight ? fmt(s.weight) : 'BW'}`;
const chips = muscles => muscles.map(m => `<span class="chip on"${T.muscleStyle(m)}>${esc(cap(m))}</span>`).join('');
// Icon + label for a heading or button. The icon is decorative; the text is the label.
const withIcon = (name, label, size = 20) => `<span class="with-icon">${icon(name, size)}<span>${label}</span></span>`;
// Whole-screen or whole-card empty state.
const empty = text => `<div class="empty">${icon('barbell', 40)}<p class="muted">${text}</p></div>`;
const workoutId = () => location.hash.split('/')[2];

// ---------- routing ----------

function pageHtml(route) {
  const [, page = '', id, sub] = route.split('/');
  const pageViews = { '': calendarView, progress: progressView, split: splitView, settings: settingsView };
  if (page === 'workout') return sub === 'summary' ? summaryView(id) : workoutView(id);
  return (pageViews[page] || calendarView)();
}

function paintPage(i, route) {
  views[i].innerHTML = pageHtml(route);
  shown[i] = { stamp: stamp(), route };
  checkDrawings(views[i]);
}

// Redraw the current page (after any change).
function render() {
  paintPage(cur, location.hash || '#/');
  if (ui.adding && cur === 0) $('#ex-name')?.focus();
  if (TABS[cur] === 'settings') showVersion();
  scheduleRefresh();
}

// Redraw another page if it's out of date, keeping its scroll position and anything typed
// but not saved yet (a field is restored only if the saved value behind it hasn't changed).
const fieldKey = el => el.id || ['action', 'id', 'ex', 'i', 'f', 'm'].map(k => el.dataset[k] ?? '').join('|');
const initialValue = el => (el.tagName === 'SELECT'
  ? ([...el.options].find(o => o.defaultSelected) || el.options[0])?.value : el.defaultValue);
function refresh(i) {
  const route = routes[TABS[i]];
  if (!isStale(i)) return;
  const same = shown[i].route === route, top = pageEls[i].scrollTop, typed = new Map();
  if (same) {
    for (const el of views[i].querySelectorAll('input, select, textarea')) {
      if (el.type !== 'file' && el.value !== initialValue(el)) typed.set(fieldKey(el), { value: el.value, was: initialValue(el) });
    }
  } else if (i === 0) ui.adding = null;   // a different workout: no half-open form
  paintPage(i, route);
  for (const el of views[i].querySelectorAll('input, select, textarea')) {
    const t = typed.get(fieldKey(el));
    if (t && initialValue(el) === t.was) el.value = t.value;
  }
  pageEls[i].scrollTop = same ? top : 0;
}

// Mark page i as the current one. The others are hidden from screen readers. (Not `inert`:
// toggling that restyles the whole page, 30–70 ms each for Progress and Split.)
function setCurrent(i) {
  pageEls.forEach((p, j) => { if (j === i) p.removeAttribute('aria-hidden'); else p.setAttribute('aria-hidden', 'true'); });
  navLinks.forEach((a, j) => {
    a.classList.toggle('active', j === i);
    if (j === i) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}

// Go to another bottom-bar page (swipe, tab tap or Back). Every page keeps its state; only the
// Log workout sheet closes.
function switchTo(i) {
  closeChartPop();   // leaving the page closes a graph popup
  if (ui.logDate) { ui.logDate = null; shown[0].stamp = null; }
  // "Set a new goal" from the celebration opens the goal editor on Progress.
  if (ui.openGoal) {
    Object.assign(ui, { exercise: ui.openGoal.name, goalEdit: ui.openGoal.name, goalPrefill: ui.openGoal.prefill, openGoal: null });
    shown[1].stamp = null;
  }
  const from = cur;
  cur = i;
  setCurrent(i);
  for (let j = Math.min(from, i); j <= Math.max(from, i); j++) refresh(j);   // every page the slide passes
  pager.goTo(i);
  if (TABS[i] === 'settings') showVersion();
}

// Bring the other pages up to date between swipes, never during one: one page per timer tick
// (so taps stay quick), waiting while a finger is down or the pages are moving.
let refreshTimer = 0;
function scheduleRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(function next() {
    if (pager.busy) { refreshTimer = setTimeout(next, 200); return; }
    const i = pageEls.findIndex((_, j) => j !== cur && isStale(j));
    if (i < 0) return;
    refresh(i);
    refreshTimer = setTimeout(next, 0);
  }, 0);
}

// The app can stay open past midnight (e.g. on a phone). When the date changes, move the
// calendar along if it was showing today, and redraw it. Other screens are left alone so
// nothing being typed is lost; they read today's date fresh when used.
let shownToday = S.today();
function checkNewDay() {
  const t = S.today();
  if (t === shownToday) return;
  if (S.ymd(ui.anchor) === shownToday) ui.anchor = startOfDay(new Date());
  if (ui.selected === shownToday) ui.selected = t;
  shownToday = t;
  dayGen++;   // other pages redraw with the new date
  scheduleRefresh();
  const page = location.hash.split('/')[1] || '';
  if (page === '' && !document.querySelector('.dialog-wrap, .rankup') && !ui.logDate) render();
}
// Another window (a second tab, or the installed app) saved: take its data and redraw, keeping
// scroll and anything typed, like a page switch does. Checked when that save happens and again
// when this window comes back, since a phone app in the background can miss the event.
function syncOtherWindows() {
  if (!S.syncFromStorage()) return;
  refresh(cur);
  scheduleRefresh();
}
window.addEventListener('storage', e => { if (e.key === 'wt-data' || e.key === null) syncOtherWindows(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { syncOtherWindows(); checkNewDay(); } });
window.addEventListener('focus', () => { syncOtherWindows(); checkNewDay(); });
setInterval(checkNewDay, 60000);

window.addEventListener('hashchange', () => {
  const i = TABS.indexOf(tabOf(location.hash));
  routes[TABS[i]] = location.hash || '#/';
  if (i !== cur) { switchTo(i); return; }
  // Within the same page (e.g. calendar → workout): start that page fresh. Other pages keep
  // their state (the add-exercise form belongs to Calendar, the goal editor to Progress).
  if (TABS[cur] === '') ui.adding = null;
  ui.logDate = null;
  // "Set a new goal" from the celebration opens the goal editor on Progress.
  if (ui.openGoal) Object.assign(ui, { exercise: ui.openGoal.name, goalEdit: ui.openGoal.name, goalPrefill: ui.openGoal.prefill, openGoal: null });
  else if (TABS[cur] === 'progress') ui.goalEdit = null;
  render();
  pageEls[cur].scrollTop = 0;
});

// ---------- views ----------

// The rest of the active split laid over the coming days, one split day per date, from Up next
// to the split's last day; it doesn't wrap around. Only a preview: nothing is saved or locked in,
// and it moves as soon as a workout is logged or Up next changes.
let plan = new Map();
function projectSplit(t) {
  const split = S.activeSplit(), next = S.upNext(split), todays = S.workoutOn(t), out = new Map();
  if (!next) return out;
  let i = split.days.indexOf(next);
  // Today's workout is already that day (not ended yet): the projection carries on after it.
  if (todays && todays.splitId === split.id && todays.dayId === next.id) i++;
  const [y, m, dd] = t.split('-').map(Number);
  let d = new Date(y, m - 1, dd + (todays ? 1 : 0));
  for (; i < split.days.length; i++, d = addDays(d, 1)) out.set(S.ymd(d), { day: split.days[i], n: i + 1, of: split.days.length });
  return out;
}

function calendarView() {
  const t = S.today(), split = S.activeSplit(), next = S.upNext(), todays = S.workoutOn(t);
  plan = projectSplit(t);

  let card;
  if (!next) {
    card = `<div class="card split">
      <div class="card-head"><span class="title">Up next</span><span class="count">${esc(split.name)}</span></div>
      <div class="card-body">${empty('This split has no days yet.')}</div>
      <div class="card-foot"><div class="end"><a class="btn primary" href="#/split">Set up your split</a></div></div>
    </div>`;
  } else {
    card = `<div class="card split">
      <div class="card-head"><span class="title">Up next</span>
        <span class="count">${esc(split.name)} · Day ${split.days.indexOf(next) + 1} of ${split.days.length}</span></div>
      <div class="card-body"><div class="next-name">${esc(next.name)}</div><div class="chips">${chips(next.muscles)}</div></div>
      <div class="card-foot">${todays ? `<span class="muted">Today: ${esc(todays.dayName)}</span>` : ''}<div class="end">${todays
        ? `<a class="btn secondary" href="#/workout/${todays.id}">Open today's workout</a>`
        : `<button class="btn primary" data-action="start-today">${withIcon('bolt', 'Start today', 18)}</button>`}</div></div>
    </div>`;
  }

  const { label, body, foot } = calendarBody(t);
  const seg = CAL_VIEWS.map(v => `<button class="${ui.view === v ? 'on' : ''}" data-action="cal-view" data-v="${v}">${cap(v)}</button>`).join('');
  const cal = `<div class="card split cal">
    <div class="card-head"><div class="seg">${seg}</div></div>
    <div class="card-body">
      <div class="month"><button class="icon round" data-action="cal-move" data-dir="-1" aria-label="Previous">‹</button>
        <strong>${label}</strong>
        <button class="icon round" data-action="cal-move" data-dir="1" aria-label="Next">›</button></div>
      ${body}
    </div>
    ${foot ? `<div class="card-foot">${foot}</div>` : ''}
  </div>`;

  const sheet = ui.logDate ? `
    <div class="backdrop" data-action="close-sheet"></div>
    <div class="sheet">
      <h3>Log workout · ${niceDate(ui.logDate, { weekday: 'short', month: 'short', day: 'numeric' })}</h3>
      <select id="log-day">${split.days.map((d, i) =>
        `<option value="${d.id}" ${d === next ? 'selected' : ''}>Day ${i + 1}: ${esc(d.name)}</option>`).join('')}</select>
      <div class="row"><button class="btn" data-action="close-sheet">Cancel</button>
      <button class="btn primary" data-action="confirm-log">Confirm</button></div>
    </div>` : '';

  return `<h1 class="app-title">LIFTS</h1>${card}${cal}${sheet}`;
}

// Body of the calendar card for the current view. Logged workouts, plus the rest of the split
// projected onto the coming days (see projectSplit).
function calendarBody(t) {
  const a = ui.anchor, [start, end] = visibleRange();
  if (ui.view === 'day') {
    const ds = S.ymd(a), w = S.workoutOn(ds), c = dayContent(ds, t);
    return {
      label: dateText(a, { weekday: 'long', month: 'long', day: 'numeric' }),
      body: `<div class="day big${w ? ' done' : plan.has(ds) ? ' planned' : ''}${ds === t ? ' today' : ''}">${c.body}</div>`,
      foot: c.foot,
    };
  }
  let label, cells;
  if (ui.view === 'month') {
    label = dateText(a, { month: 'long', year: 'numeric' });
    cells = '<div></div>'.repeat((start.getDay() + 6) % 7);
    for (let d = start; d <= end; d = addDays(d, 1)) cells += tile(d, t, false);
  } else {
    // Week: one row, Monday to Sunday.
    label = `${shortDate(start)} – ${shortDate(end)}`;
    cells = '';
    for (let d = start; d <= end; d = addDays(d, 1)) cells += tile(d, t, false);
  }
  const grid = `<div class="grid">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<div class="wd">${d}</div>`).join('')}${cells}</div>`;
  return { label, body: grid + dayPanel(t) };
}

// First and last date shown by the current view.
function visibleRange() {
  const a = ui.anchor;
  if (ui.view === 'day') return [a, a];
  if (ui.view === 'week') { const s = startOfWeek(a); return [s, addDays(s, 6)]; }
  return [new Date(a.getFullYear(), a.getMonth(), 1), new Date(a.getFullYear(), a.getMonth() + 1, 0)];
}
const inView = ds => { const [s, e] = visibleRange(); return !!ds && ds >= S.ymd(s) && ds <= S.ymd(e); };

// One day tile, the same in Week and Month. A future day can be picked only to view
// its projected split day.
function tile(d, t, withMonth) {
  const ds = S.ymd(d), w = S.workoutOn(ds), p = !w && plan.get(ds);
  const mon = withMonth || d.getDate() === 1 ? `<em>${dateText(d, { month: 'short' })}</em>` : '';
  return `<button class="day${w ? ' done' : p ? ' planned' : ''}${ds === t ? ' today' : ''}${ds === ui.selected ? ' selected' : ''}" data-action="pick-day" data-date="${ds}" ${ds > t && !p ? 'disabled' : ''}
    aria-label="${dateText(d, { weekday: 'long', month: 'long', day: 'numeric' })}${w ? `, ${esc(w.dayName)}` : p ? `, projected: ${esc(p.day.name)}` : ''}">
    <span>${mon}${d.getDate()}</span>${w ? `<small>${esc(w.dayName)}</small>` : p ? `<small>${esc(p.day.name)}</small>` : ''}</button>`;
}

// The split day projected onto a date with nothing logged.
const planned = p => `<div class="plan-tag">Projected · Day ${p.n} of ${p.of}</div>
  <div class="next-name">${esc(p.day.name)}</div>${p.day.muscles.length ? `<div class="chips">${chips(p.day.muscles)}</div>` : ''}`;

// A day's muscles and sets, used by the Day tile and the panel under the grid.
function dayContent(ds, t) {
  const w = S.workoutOn(ds);
  if (w) {
    const exs = w.exercises.length ? w.exercises.map(e => `<div class="set-row day-ex"><span class="ex-name">${esc(e.name)}</span>
        <span>${e.sets.length ? e.sets.map(setText).join(', ') : 'No sets'}</span></div>`).join('')
      : '<p class="muted">No exercises logged.</p>';
    return {
      body: `<div class="next-name">${esc(w.dayName)}</div><div class="chips">${chips(w.muscles)}</div>${exs}`,
      foot: `<div class="end"><a class="btn primary" href="#/workout/${w.id}">Open workout</a></div>`,
    };
  }
  const p = plan.get(ds);
  if (ds === t) return { body: `<p class="muted">Nothing logged yet.</p>${p ? planned(p) : ''}` };
  if (ds < t) {
    return {
      body: '<p class="muted">Nothing logged.</p>',
      foot: S.activeSplit().days.length ? `<div class="end"><button class="btn secondary" data-action="day" data-date="${ds}">Log workout</button></div>` : '',
    };
  }
  if (p) return { body: `${planned(p)}<p class="muted">A preview of your split, not locked in.</p>` };
  return { body: '<p class="muted">Nothing planned.</p>' };
}

// Details of the tapped day, under the grid.
function dayPanel(t) {
  if (!inView(ui.selected)) return '';
  const c = dayContent(ui.selected, t);
  return `<div class="day-panel">
    <div class="dp-date">${niceDate(ui.selected, { weekday: 'long', month: 'long', day: 'numeric' })}</div>
    ${c.body}${c.foot ? `<div class="dp-actions">${c.foot}</div>` : ''}</div>`;
}

function workoutView(id) {
  const w = S.getWorkout(id);
  if (!w) return `<h1>Not found</h1>${empty("This workout doesn't exist. It may have been deleted.")}<a class="btn" href="#/">Back to calendar</a>`;
  const unit = 'lb';
  // Groups come from the workout's own snapshot, never from the current split.
  const groups = [...new Set([...w.muscles, ...w.exercises.map(e => e.muscle)])];
  if (!groups.length) groups.push('general');

  const sections = groups.map(mu => `
    <section>
      <div class="group-label"${T.muscleStyle(mu)}>${esc(mu)}</div>
      ${w.exercises.filter(e => e.muscle === mu).map(e => exerciseCard(w, e, unit)).join('')}
      ${ui.adding === mu ? addExerciseForm(w, mu)
        : `<button class="btn secondary pill small" data-action="show-add" data-muscle="${esc(mu)}">+ Exercise</button>`}
    </section>`).join('');

  return `<a class="back" href="#/">‹ Calendar</a>
    <h1>${esc(w.dayName)}</h1>
    <div class="subtitle">${niceDate(w.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
      · Total <span id="w-total" class="hl">${fmt(S.workoutVolume(w))}</span> ${unit}</div>
    <div class="set workout-bw"><span class="muted">Bodyweight</span><input type="number" inputmode="decimal" min="0" step="any" value="${w.bodyweight ?? ''}"
      placeholder="—" data-action="workout-bw" aria-label="Bodyweight for this workout" aria-describedby="wbw-err"> lb</div>
    <div class="err" id="wbw-err" role="alert" hidden></div>
    ${sections}
    ${S.isFinished(w)
      ? `<a class="btn primary end-workout" href="#/workout/${w.id}/summary">View summary</a>`
      : '<button class="btn primary end-workout" data-action="end-workout">End workout</button>'}
    <button class="btn danger" data-action="del-workout">Delete workout</button>`;
}

// After ending a workout (and from View summary): total weight lifted and the top 3 lifts.
// Drawn from the workout each time, so later edits show up here.
function summaryView(id) {
  const w = S.getWorkout(id);
  if (!w) return `<h1>Not found</h1>${empty("This workout doesn't exist. It may have been deleted.")}<a class="btn" href="#/">Back to calendar</a>`;
  const { total, top } = S.workoutSummary(w);
  const lifts = top.length
    ? top.map((x, i) => `<div class="set-row top-lift"><span class="n">${i + 1}</span><span class="ex-name">${esc(x.name)}</span><span class="end">${setText(x.set)}${x.set.weight ? ' lb' : ''}</span></div>`).join('')
    : '<p class="muted">No sets logged.</p>';
  return `<h1>Workout summary</h1>
    <div class="subtitle">${esc(w.dayName)} · ${niceDate(w.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</div>
    <div class="card"><div class="muted">${withIcon('weight', 'Total weight lifted', 18)}</div><div class="big">${fmt(total)} lb</div></div>
    <div class="card"><h3>${withIcon('trophy', 'Top lifts')}</h3>${lifts}</div>
    <a class="btn primary end-workout" href="#/">Done</a>`;
}

function exerciseCard(w, e, unit) {
  const last = S.lastTime(e.name, w.date);
  const prev = e.sets[e.sets.length - 1] || last?.sets[0];
  const n = e.sets.length;
  const ph = needsWeight(S.liftFor(e)) ? 'lb' : 'BW'; // blank = bodyweight only where that makes sense
  const rows = e.sets.map((s, i) => `
    <div class="set-row"><span class="n">${i + 1}</span>
      <input type="number" inputmode="numeric" min="1" value="${s.reps}" data-action="edit-set" data-ex="${e.id}" data-i="${i}" data-f="reps" aria-label="Reps"> reps ×
      <input type="number" inputmode="decimal" min="0" step="any" value="${s.weight || ''}" placeholder="${ph}" data-action="edit-set" data-ex="${e.id}" data-i="${i}" data-f="weight" aria-label="Weight"> ${unit}
      <button class="icon" data-action="del-set" data-ex="${e.id}" data-i="${i}" aria-label="Delete set">✕</button>
    </div>`).join('');

  return `<div class="card split">
    <div class="card-head">${exerciseArt(e.name, savedEntry(e.muscle, e.name)?.liftId)}<span class="title">${esc(e.name)}</span>${miniRank(e)}<span class="count">${n} set${n === 1 ? '' : 's'}</span>
      <button class="icon round" data-action="del-ex" data-ex="${e.id}" aria-label="Delete exercise">✕</button></div>
    <div class="card-body">
      ${goalNote(e.name)}
      ${last ? `<div class="last">Last time (${niceDate(last.date)}): ${last.sets.map(s => `<b>${setText(s)}</b>`).join(', ')}</div>` : ''}
      ${rows || '<div class="muted">No sets yet.</div>'}
      <div class="err" id="err-${e.id}" role="alert" hidden></div>
    </div>
    <div class="card-foot">
      <input id="r-${e.id}" type="number" inputmode="numeric" min="1" placeholder="reps" value="${prev?.reps ?? ''}" aria-label="Reps">
      <span class="lbl">reps ×</span>
      <input id="w-${e.id}" type="number" inputmode="decimal" min="0" step="any" placeholder="${ph}" value="${prev?.weight || ''}" aria-label="Weight">
      <span class="lbl">${unit}</span>
      <div class="end"><button class="btn primary" data-action="add-set" data-ex="${e.id}">Add set</button></div>
    </div>
  </div>`;
}

// ---------- set validation ----------

// Barbell, dumbbell and machine lifts need a real weight; blank/0 would mean bodyweight.
const needsWeight = lift => !!lift && lift.load !== 'added_to_bodyweight';
const REPS_ERROR = 'Reps must be a whole number of 1 or more.';

function readReps(el) {
  const v = el.value.trim();
  if (el.validity.badInput || v === '') return { error: REPS_ERROR };
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 ? { value: n } : { error: REPS_ERROR };
}

// Blank weight means bodyweight (stored as 0). A value the browser can't read is an
// error, never bodyweight.
function readWeight(el, lift) {
  if (el.validity.badInput) return { error: "Weight isn't a valid number." };
  const v = el.value.trim();
  if (v === '') {
    return needsWeight(lift)
      ? { error: `Enter the weight. Blank means bodyweight, which doesn't apply to ${lift.name}.` }
      : { value: 0 };
  }
  const n = Number(v);
  if (!Number.isFinite(n)) return { error: "Weight isn't a valid number." };
  if (n < 0) return { error: "Weight can't be negative." };
  if (n === 0 && needsWeight(lift)) return { error: `Enter a weight above 0. 0 means bodyweight, which doesn't apply to ${lift.name}.` };
  return { value: n };
}

// ---------- typo check ----------

// Heaviest weight for this exercise in workouts dated before this one (0 if none).
function earlierBest(name, date) {
  let best = 0;
  for (const w of S.state.workouts) {
    if (w.date >= date) continue;
    for (const e of w.exercises) if (sameName(e.name, name)) for (const s of e.sets) best = Math.max(best, s.weight || 0);
  }
  return best;
}

// Reasons a set looks like a typo: over 1,000 lb, more than double the earlier best, or Olympian.
function typoWarnings(ex, w, reps, weight) {
  const out = [];
  if (weight > 1000) out.push(['heavy', `${fmt(weight)} lb is over 1,000 lb.`]);
  const best = earlierBest(ex.name, w.date);
  if (best > 0 && weight > 2 * best) out.push(['double', `That's more than double your earlier best of ${fmt(best)} lb.`]);
  const lift = S.liftFor(ex), bw = w?.bodyweight;   // judged at this workout's bodyweight
  if (lift && bw > 0) {
    const e = R.e1rm(reps, weight, lift, bw), th = R.thresholds(lift, bw);
    if (e !== null && e >= th[th.length - 1]) out.push(['olympian', `That would rank ${R.RANKS[R.RANKS.length - 1]} on ${lift.name}.`]);
  }
  return out;
}

// In-app popup, used instead of the browser's confirm() and alert().
// Resolves true for the OK button, false for cancel, Esc or a tap outside.
// `cancel: null` shows a single OK button (a notice). `danger` makes OK red.
// Only one is open at a time; a second request while one is showing resolves false.
function confirmDialog({ title, lines = [], ok = 'Save anyway', cancel = 'Fix it', danger = false }) {
  if (document.querySelector('.dialog-wrap')) return Promise.resolve(false);
  return new Promise(resolve => {
    const lastFocus = document.activeElement;
    const wrap = document.createElement('div');
    wrap.className = 'dialog-wrap';
    wrap.innerHTML = `<div class="backdrop" data-close></div>
      <div class="card split dialog" role="${cancel === null ? 'alertdialog' : 'dialog'}" aria-modal="true" aria-labelledby="dlg-title">
        <div class="card-head"><span class="title" id="dlg-title">${esc(title)}</span></div>
        ${lines.length ? `<div class="card-body">${lines.map(l => `<p>${esc(l)}</p>`).join('')}</div>` : ''}
        <div class="card-foot"><div class="end">
          ${cancel === null ? '' : `<button class="btn ghost" data-no>${esc(cancel)}</button>`}<button class="btn primary${danger ? ' destructive' : ''}" data-yes>${esc(ok)}</button>
        </div></div></div>`;
    const done = v => {
      document.removeEventListener('keydown', onKey, true);
      wrap.remove();
      if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
      resolve(v);
    };
    const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); } };
    wrap.addEventListener('click', e => {
      e.stopPropagation();
      if (e.target.closest('[data-yes]')) done(true);
      else if (e.target.closest('[data-no]') || e.target.hasAttribute('data-close')) done(false);
    });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(wrap);
    (wrap.querySelector('[data-no]') || wrap.querySelector('[data-yes]')).focus();
  });
}

// Ask first, then run `action` and re-render if confirmed.
function ask(opts, action) {
  confirmDialog({ cancel: 'Cancel', ...opts }).then(ok => {
    if (!ok) return;
    action();
    render();
  });
}
const notice = (title, lines = []) => confirmDialog({ title, lines, ok: 'OK', cancel: null });

const typoTitle = (reps, weight) => `Is ${reps} × ${fmt(weight)} lb right?`;

// Add a set after the typo check; the rank-up plays only once it's saved.
async function addSetChecked(wid, ex, reps, weight, repsEl, weightEl) {
  const warn = typoWarnings(ex, S.getWorkout(wid), reps, weight);
  if (warn.length) {
    ui.asking = true;
    const ok = await confirmDialog({ title: typoTitle(reps, weight), lines: warn.map(x => x[1]) });
    ui.asking = false;
    if (!ok) { weightEl.focus(); return; }   // nothing saved; the typed values stay
  }
  const before = rankNow(ex), goalBefore = G.goalStatus(ex.name)?.state, prBefore = G.bestEstimate(ex.name);
  if (!S.addSet(wid, ex.id, reps, weight)) { showSetError(ex.id, "This set couldn't be saved.", repsEl); return; }
  render();
  celebrate(before, ex, prBefore);
  checkGoal(ex.name, goalBefore);
}

// Edit a set after the typo check. Only asks about problems the edit adds.
async function editSetChecked(wid, ex, i, field, value, el) {
  const set = ex.sets[i];
  if (!set) return;
  const after = { ...set, [field]: value }, w = S.getWorkout(wid);
  const had = new Set(typoWarnings(ex, w, set.reps, set.weight).map(x => x[0]));
  const warn = typoWarnings(ex, w, after.reps, after.weight).filter(x => !had.has(x[0]));
  if (warn.length) {
    ui.asking = true;
    const ok = await confirmDialog({ title: typoTitle(after.reps, after.weight), lines: warn.map(x => x[1]) });
    ui.asking = false;
    if (!ok) { showSetError(ex.id, `Not saved. Fix the ${field}, or change it again to confirm.`, el); el.focus(); return; }
  }
  const before = rankNow(ex), goalBefore = G.goalStatus(ex.name)?.state, prBefore = G.bestEstimate(ex.name);
  if (!S.updateSet(wid, ex.id, i, field, value)) { showSetError(ex.id, "This change couldn't be saved.", el); return; }
  clearSetError(ex.id, el);
  $('#w-total').textContent = fmt(S.workoutVolume(S.getWorkout(wid)));
  if (celebrate(before, ex, prBefore)) {
    // Refresh the rank chip next to the name without re-rendering the inputs.
    const chip = el.closest('.card')?.querySelector('.rank-chip');
    if (chip) chip.outerHTML = miniRank(ex);
  }
  // Refresh the goal line the same way (an edit can reach, or un-reach, the goal).
  const note = el.closest('.card')?.querySelector('.goal-note');
  if (note) note.outerHTML = goalNote(ex.name);
  checkGoal(ex.name, goalBefore);
}

function showSetError(eid, message, el) {
  const box = $(`#err-${eid}`);
  box.textContent = message;
  box.hidden = false;
  el.classList.add('bad');
}

function clearSetError(eid, el) {
  el.classList.remove('bad');
  const box = $(`#err-${eid}`);
  if (box && !box.closest('.card').querySelector('.bad')) box.hidden = true;
}

function addExerciseForm(w, mu) {
  const key = exerciseKey;
  const inWorkout = new Set(w.exercises.filter(e => e.muscle === mu).map(e => key(e.name)));
  // Used before: this group's saved exercises, most recently logged first.
  const lastUsed = new Map();
  for (const x of S.state.workouts) for (const e of x.exercises) {
    if (e.muscle === mu && (lastUsed.get(key(e.name)) || '') < x.date) lastUsed.set(key(e.name), x.date);
  }
  const mine = S.savedFor(mu);
  const saved = mine.filter(x => !inWorkout.has(key(x.name)))
    .sort((a, b) => (lastUsed.get(key(b.name)) || '').localeCompare(lastUsed.get(key(a.name)) || '') || a.name.localeCompare(b.name));
  // Presets for this group, minus ones you already have (however you spelled them) or logged here.
  const have = new Set(mine.map(x => key(x.name)));
  const presets = (PRESETS[mu] || []).filter(([n]) => !have.has(key(n)) && !inWorkout.has(key(n)));
  const tile = (name, liftId, attrs) =>
    `<button class="pick-tile" ${attrs} data-muscle="${esc(mu)}" data-name="${esc(name)}" data-key="${esc(key(name))}">${exerciseArt(name, liftId)}<span>${esc(name)}</span></button>`;
  const section = (title, tiles) => tiles.length ? `<div class="pick-section"><div class="muted">${title}</div><div class="pick-grid">${tiles.join('')}</div></div>` : '';
  return `<div class="card split add-ex">
    <div class="card-head"><span class="title">Add ${esc(mu)} exercise</span></div>
    <div class="card-body">
      <input id="ex-name" placeholder="Search or type a new exercise" autocomplete="off" aria-label="Search or type an exercise name">
      <div id="ex-preview" class="last" hidden></div>
      ${section('Used before', saved.map(x => tile(x.name, x.liftId, 'data-action="pick-saved"')))}
      ${section('Presets', presets.map(([n, , liftId]) => tile(n, liftId, `data-action="pick-preset" data-lift="${liftId || ''}"`)))}
      <p class="muted pick-none" hidden>No match. Tap Add to add it as a new exercise.</p>
    </div>
    <div class="card-foot"><div class="end">
      <button class="btn ghost" data-action="cancel-add">Cancel</button>
      <button class="btn primary" data-action="add-ex" data-muscle="${esc(mu)}">Add</button>
    </div></div>
  </div>`;
}

// Live search in the add-exercise form: filters the tiles; the Add button names what it adds
// when the text isn't one of them.
function filterExercisePicker(input) {
  const form = input.closest('.add-ex'), q = input.value.trim(), k = exerciseKey(q), low = q.toLowerCase();
  let shown = 0, exact = false;
  for (const t of form.querySelectorAll('.pick-tile')) {
    const hit = !q || t.dataset.key.includes(k) || t.dataset.name.toLowerCase().includes(low);
    t.hidden = !hit;
    if (hit) shown++;
    if (q && t.dataset.key === k) exact = true;
  }
  for (const s of form.querySelectorAll('.pick-section')) s.hidden = !s.querySelector('.pick-tile:not([hidden])');
  form.querySelector('.pick-none').hidden = !q || shown > 0;
  const add = form.querySelector('[data-action="add-ex"]');
  add.textContent = q && !exact ? `Add "${q.length > 24 ? `${q.slice(0, 23)}…` : q}"` : 'Add';
}

// ---------- ranks ----------

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const savedEntry = (muscle, name) => S.state.exercises.find(x => x.muscle === muscle && sameName(x.name, name));
// A saved exercise with this name, preferring one linked to a lift (Progress lists names only).
const savedForName = name => name && (S.state.exercises.find(x => x.liftId && sameName(x.name, name))
  || S.state.exercises.find(x => sameName(x.name, name)));
const rankOf = saved => (saved?.liftId
  ? R.rankFor(saved.liftId, S.setsFor(saved.muscle, saved.name)) : null);
const oneDp = lb => Math.round(lb * 10) / 10;
const NO_BW = `<p class="muted">Set your bodyweight in <a href="#/settings">Settings</a> to see ranks.</p>`;

// Rank-up: compare the lift's rank from just before a set is saved with just after.
// Plays only when an existing rank goes up (not the first rank, not on load), once per save.
// With the Good Boy switch on, a new best estimated 1RM (not the lift's first) shows the PR
// screen; a rank-up shows the text on the rank-up screen instead, so it appears once.
const rankNow = ex => rankOf(savedEntry(ex.muscle, ex.name));
function celebrate(before, ex, prBefore = null) {
  const after = rankNow(ex);
  if (before?.best == null || after?.best == null || after.index <= before.index) {
    const best = G.bestEstimate(ex.name);
    if (S.goodBoyOn() && prBefore !== null && best !== null && best > prBefore + 1e-9) {
      const added = G.isAdded(G.liftForName(ex.name));
      playPR({ lift: ex.name, text: `est. ${goalWeight(best, added)}${added ? ' added' : ''}` });
    }
    return false;
  }
  playRankUp({ from: before.index, to: after.index, lift: after.lift.name, goodBoy: S.goodBoyOn(), sound: S.soundOn() });
  return true;
}

// Small badge next to an exercise name in the workout view.
function miniRank(e) {
  const r = rankOf(savedEntry(e.muscle, e.name));
  return r && r.best !== null ? `<span class="rank-chip">${badgeIcon(r.index, 22)}${r.name}</span>` : '';
}

function rankText(r) {
  if (r.best === null) return '<span class="muted">No qualifying sets yet</span>';
  const best = r.lift.load === 'added_to_bodyweight' ? `+${fmt(oneDp(r.best))} lb added` : `${fmt(oneDp(r.best))} lb`;
  const next = r.next ? `${fmt(Math.ceil(r.next.lb))} lb to ${r.next.name}` : 'Top rank';
  return `Est. 1RM ${best} · ${next}`;
}

function recordText(r) {
  if (!r.rec) return '';
  const pct = r.best !== null ? ` · you're at ${Math.round((r.best / r.rec.lb) * 100)}%` : '';
  return `<div class="muted record">${icon('trophy', 16)}IPF ${r.rec.cls} class record: ${fmt(oneDp(r.rec.lb))} lb${pct}</div>`;
}

function rankRow(r, title, size) {
  return `<div class="rank-row">${r.best !== null ? badgeIcon(r.index, size) : `<span class="badge-empty" style="width:${size}px;height:${size}px"></span>`}
    <div><strong>${title}</strong><div>${rankText(r)}</div>${recordText(r)}</div></div>`;
}

function ranksCard() {
  const linked = S.state.exercises.filter(x => x.liftId && R.liftById(x.liftId)).sort((a, b) => a.name.localeCompare(b.name));
  let body;
  if (!linked.length) body = '<p class="muted">Link saved exercises to lifts on the <a href="#/split">Split</a> tab to rank them.</p>';
  else body = linked.map(x => {
    const r = rankOf(x);
    // No bodyweight on any workout with this lift's sets.
    if (!r) return `<div class="rank-row"><div><strong>${esc(x.name)} · Unranked</strong>${NO_BW}</div></div>`;
    return rankRow(r, `${esc(x.name)} · ${r.best !== null ? r.name : 'Unranked'}`, 36);
  }).join('');
  return `<div class="card"><h3>${withIcon('medal', 'Ranks')}</h3>${body}</div>`;
}

function progressView() {
  const unit = 'lb', names = S.exerciseNames();
  if (!names.includes(ui.exercise)) ui.exercise = names[0];
  const seg = (m, label) => `<button class="${ui.metric === m ? 'on' : ''}" data-action="metric" data-m="${m}">${label}</button>`;

  // Rank for the selected exercise, if a saved exercise with that name is linked.
  const linked = ui.exercise && S.state.exercises.find(x => R.liftById(x.liftId) && sameName(x.name, ui.exercise));
  let rankBlock = '';
  if (linked) {
    const r = rankOf(linked);
    rankBlock = !r ? NO_BW : rankRow(r, r.best !== null ? r.name : 'Unranked', 56);
  }

  return `<h1>Progress</h1>
    <div class="card"><div class="muted">${withIcon('weight', 'Total weight lifted', 18)}</div><div class="big">${fmt(S.totalLifted())} ${unit}</div></div>
    ${names.length ? `<div class="card">
      <div class="ex-pick">${exerciseArt(ui.exercise, savedForName(ui.exercise)?.liftId)}
      <select data-action="pick-ex" aria-label="Exercise">${names.map(n => `<option ${n === ui.exercise ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
      ${rankBlock}
      ${goalBlock(ui.exercise)}
      <div class="muted graph-label">${withIcon('trending-up', 'Progress graph', 18)}</div>
      <div class="seg">${seg('max', 'Heaviest')}${seg('volume', 'Volume')}${seg('e1rm', 'Est. 1RM')}</div>
      <div class="chart-wrap">${progressChart(ui.exercise, unit)}</div>
    </div>` : `<div class="card">${empty('Log some sets to see graphs here.')}</div>`}
    ${ranksCard()}
    ${whereYouRankCard()}`;
}

// ---------- where you rank (OpenPowerlifting percentiles, see percentiles.js) ----------

function whereYouRankCard() {
  const head = `<h3>${withIcon('users', 'Where you rank')}</h3>`;
  const table = P.data();
  if (!table) return `<div class="card">${head}<p class="muted">The comparison data isn't available right now.</p></div>`;
  const sex = S.state.sex, missing = [!sex && 'sex', !(S.state.bodyweight > 0) && 'bodyweight'].filter(Boolean);
  const foot = `<p class="muted wyr-foot">Data from OpenPowerlifting, updated ${esc(niceDate(table.updated, { month: 'short', day: 'numeric', year: 'numeric' }))}.</p>`;
  if (missing.length) {
    return `<div class="card">${head}<p class="muted">Set your ${missing.join(' and ')} in <a href="#/settings">Settings</a> to see where you rank.</p>${foot}</div>`;
  }
  const best = P.bestLifts();
  const tabs = P.LIFTS.filter(L => L.key !== 'total' || best.total);
  if (!tabs.some(L => L.key === ui.rankLift)) ui.rankLift = (tabs.find(L => best[L.key]) || tabs[0]).key;
  const L = tabs.find(x => x.key === ui.rankLift);
  const seg = `<div class="seg">${tabs.map(x => `<button class="${x.key === L.key ? 'on' : ''}" data-action="rank-lift" data-l="${x.key}">${x.name}</button>`).join('')}</div>`;
  const b = best[L.key];
  let body;
  if (!b) {
    body = `<p class="muted">No ${L.name.toLowerCase()} sets that count toward an estimate yet (1–12 reps, in a workout with a bodyweight). Lifts link to ${L.name.toLowerCase()} on the <a href="#/split">Split</a> tab.</p>`;
  } else {
    const st = P.standing(sex, L.key, b), c = st.cls;
    const range = c.lbFrom === null ? `up to ${fmt(Math.round(c.lbTo))} lb` : c.lbTo === null ? `over ${fmt(Math.round(c.lbFrom))} lb` : `${fmt(Math.round(c.lbFrom))}–${fmt(Math.round(c.lbTo))} lb`;
    const what = L.key === 'total' ? 'Est. total' : 'Est. 1RM';
    const bwText = L.key === 'total' ? `${fmt(oneDp(b.bw))} lb bodyweight (the heaviest of the three lifts' workouts)` : `${fmt(oneDp(b.bw))} lb bodyweight`;
    const detail = `<p class="muted wyr-detail">${what} ${fmt(Math.round(b.lb))} lb at ${bwText} · ${c.label} class (${range})${st.group ? `, ${fmt(st.group.n)} lifters` : ''}</p>`;
    body = st.group
      ? `${rankCurve(st.group.q, st.kg, b.lb)}
        <p class="wyr-line">Stronger than <b>${st.shown}%</b> of raw ${sex} powerlifters at your bodyweight.</p>${detail}`
      : `<p class="muted">Not enough lifters in this class to compare.</p>${detail}`;
  }
  return `<div class="card">${head}${seg}${body}
    <p class="muted wyr-note">Powerlifting competitors are stronger than typical gym goers, so these numbers read lower than a comparison with gym goers would. Your lifts are estimates from your sets; theirs are lifted at meets.</p>
    ${foot}</div>`;
}

// The class's real distribution (skew and all) with your spot marked and the area below it shaded.
function rankCurve(q, kg, lb) {
  const W = 340, H = 150, L = 12, Rt = 12, T = 30, B = 22;
  const { lo, hi, pts } = P.density(q);
  const x = v => L + ((Math.min(Math.max(v, lo), hi) - lo) / (hi - lo)) * (W - L - Rt);
  const y = v => T + (1 - v) * (H - T - B);
  const base = H - B, f = n => n.toFixed(1);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${f(x(p.kg))},${f(y(p.y))}`).join(' ');
  const all = `M${f(x(lo))},${base} ${pts.map(p => `L${f(x(p.kg))},${f(y(p.y))}`).join(' ')} L${f(x(hi))},${base}Z`;
  // Height of the curve at your spot (linear between grid points).
  const at = v => {
    if (v <= pts[0].kg) return pts[0].y;
    for (let i = 1; i < pts.length; i++) if (pts[i].kg >= v) {
      const a = pts[i - 1], t = (v - a.kg) / (pts[i].kg - a.kg);
      return a.y + t * (pts[i].y - a.y);
    }
    return pts[pts.length - 1].y;
  };
  const ux = x(kg), uy = y(kg <= lo || kg >= hi ? 0 : at(kg));
  const below = kg <= lo ? '' : `M${f(x(lo))},${base} ${pts.filter(p => p.kg < kg).map(p => `L${f(x(p.kg))},${f(y(p.y))}`).join(' ')} L${f(ux)},${f(uy)} L${f(ux)},${base}Z`;
  // Round lb ticks, 3 to 5 of them.
  const loLb = lo * P.LB_PER_KG, hiLb = hi * P.LB_PER_KG;
  const step = [25, 50, 100, 200, 250, 500].find(s => (hiLb - loLb) / s <= 5) || 1000;
  let ticks = '';
  for (let t = Math.ceil(loLb / step) * step; t <= hiLb; t += step) {
    const tx = x(t / P.LB_PER_KG);
    if (tx < L + 10 || tx > W - Rt - 10) continue;
    ticks += `<line class="tk" x1="${f(tx)}" x2="${f(tx)}" y1="${base}" y2="${base + 4}"/><text class="axis" x="${f(tx)}" y="${H - 4}" text-anchor="middle">${t}</text>`;
  }
  const label = `You · ${fmt(Math.round(lb))} lb`, anchor = ux < 70 ? 'start' : ux > W - 70 ? 'end' : 'middle';
  return `<svg class="rank-curve" viewBox="0 0 ${W} ${H}" role="img" aria-label="Distribution of this lift in your class, with your estimate marked">
    <path class="all" d="${all}"/>${below ? `<path class="below" d="${below}"/>` : ''}<path class="curve" d="${line}"/>
    <line class="base" x1="${L}" x2="${W - Rt}" y1="${base}" y2="${base}"/>${ticks}
    <line class="you" x1="${f(ux)}" x2="${f(ux)}" y1="${T - 6}" y2="${base}"/><circle class="you-dot" cx="${f(ux)}" cy="${f(uy)}" r="5"/>
    <text class="you-label" x="${f(ux)}" y="${T - 12}" text-anchor="${anchor}">${label}</text></svg>`;
}


// ---------- graph popup ----------
// Tapping anywhere on a progress graph picks the nearest dot, highlights it and shows its value
// and date in a small popup above it (below it when there's no room above). A tap elsewhere,
// a new graph type or lift (the graph is redrawn) or leaving the page closes it.
function closeChartPop() {
  document.querySelectorAll('.chart-pop').forEach(p => p.remove());
  document.querySelectorAll('.chart .dot.on').forEach(d => d.classList.remove('on'));
}

function openChartPop(chart, x, y) {
  const dots = [...chart.querySelectorAll('.dot')];
  if (!dots.length) return;
  let best = null, bestD = Infinity;
  for (const dot of dots) {
    const r = dot.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y);
    if (d < bestD) { bestD = d; best = dot; }
  }
  closeChartPop();
  best.classList.add('on');
  const wrap = chart.closest('.chart-wrap'), w = wrap.getBoundingClientRect(), r = best.getBoundingClientRect();
  const pop = document.createElement('div');
  pop.className = 'chart-pop';
  pop.setAttribute('role', 'status');
  pop.innerHTML = `<b>${esc(best.dataset.v)}</b><span>${esc(best.dataset.d)}</span>`;
  wrap.appendChild(pop);
  const cx = r.left + r.width / 2 - w.left, cy = r.top + r.height / 2 - w.top, gap = 12;
  const pw = pop.offsetWidth, ph = pop.offsetHeight;
  const left = Math.max(0, Math.min(w.width - pw, cx - pw / 2));
  const above = r.top + r.height / 2 - gap - ph >= 8;   // room above the dot on screen
  pop.classList.add(above ? 'above' : 'below');
  pop.style.left = `${left}px`;
  pop.style.top = `${above ? cy - gap - ph : cy + gap}px`;
  pop.style.setProperty('--arrow', `${Math.max(10, Math.min(pw - 10, cx - left))}px`);
}

document.addEventListener('click', e => {
  const chart = e.target.closest?.('.chart-wrap .chart');
  if (chart) openChartPop(chart, e.clientX, e.clientY);
});
document.addEventListener('pointerdown', e => {
  if (!e.target.closest?.('.chart-wrap')) closeChartPop();
}, true);
// ---------- 1RM goals ----------

// "275 lb", or "+90 lb" for pull-ups and dips (added weight).
const goalWeight = (lb, added) => `${added ? '+' : ''}${fmt(oneDp(lb))} lb`;

// Goal card section on Progress: set / edit / remove, progress bar, status, weights for 1–8 reps.
function goalBlock(name) {
  const g = G.goalStatus(name), added = G.isAdded(G.liftForName(name));
  const head = (actions = '') => `<div class="goal-head"><span class="goal-title">${withIcon('target', '1RM goal', 18)}</span>${actions}</div>`;
  if (ui.goalEdit === name) {
    const v = ui.goalPrefill ?? g?.goal ?? '';
    return `<div class="goal">${head()}
      <div class="goal-edit"><input id="goal-input" type="number" inputmode="decimal" min="0" step="any" value="${v}"
        placeholder="${added ? 'e.g. 45' : 'e.g. 275'}" aria-label="Goal 1RM in ${added ? 'lb added' : 'lb'}" aria-describedby="goal-err">
        <span class="muted">${added ? 'lb added' : 'lb'}</span></div>
      ${added ? '<p class="muted goal-hint">For pull-ups and dips the goal is weight added to your bodyweight.</p>' : ''}
      <div class="err" id="goal-err" role="alert" hidden></div>
      <div class="goal-actions"><button class="btn ghost small" data-action="goal-cancel">Cancel</button>
        <button class="btn primary small" data-action="goal-save">Save goal</button></div></div>`;
  }
  if (!g) return `<div class="goal"><button class="btn secondary small" data-action="goal-edit">${withIcon('target', 'Set 1RM goal', 16)}</button></div>`;
  if (g.needsBw) return `<div class="goal">${head(goalButtons())}<p>Goal <b>${goalWeight(g.goal, true)}</b></p>${NO_BW}</div>`;

  const status = g.state === 'reached'
    ? `<p class="goal-status reached">${icon('check', 18)}Reached ${niceDate(g.hit.date)} with ${g.hit.reps} × ${goalWeight(g.hit.weight, added)}</p>`
    : g.state === 'ready' ? '<p class="goal-status ready">Your estimate is past your goal. You look ready to test it.</p>'
      : `<p class="goal-status">${g.best === null ? 'No sets that count toward an estimate yet (1–12 reps).' : `<b>${fmt(oneDp(g.left))} lb</b> to go`}</p>`;
  const reps = g.reps.map(([r, w]) => `<div><span class="muted">${r} rep${r === 1 ? '' : 's'}</span><b>${added && w === 0 ? 'BW' : goalWeight(w, added)}</b></div>`).join('');
  return `<div class="goal">${head(goalButtons())}
    <p>Goal <b>${goalWeight(g.goal, added)}</b> · Best est. 1RM <b>${g.best === null ? '—' : goalWeight(g.best, added)}</b></p>
    <div class="goal-bar" role="progressbar" aria-label="Progress to goal" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(g.pct)}"><span style="width:${g.pct}%"></span></div>
    ${status}
    <div class="muted goal-sub">To get there</div>
    <div class="goal-reps">${reps}</div></div>`;
}
const goalButtons = () => `<span class="goal-btns"><button class="btn ghost small" data-action="goal-edit">Edit</button>
  <button class="btn ghost small" data-action="goal-remove">Remove</button></span>`;

// The progress graph for the chosen metric. Est. 1RM uses the rank maths and shows the goal.
function progressChart(name, unit) {
  if (ui.metric !== 'e1rm') return lineChart(S.series(name, ui.metric), unit);
  const lift = G.liftForName(name), added = G.isAdded(lift);
  const pts = G.e1rmSeries(name);
  if (!pts.length && added && !(S.state.bodyweight > 0)) return NO_BW;
  if (!pts.length) return '<p class="muted">No sets that count toward an estimate yet (1–12 reps).</p>';
  return lineChart(pts, added ? 'lb added' : unit, { goal: S.goalFor(name) });
}

// Goal editor's Save: a number above 0, otherwise an inline message and nothing saved.
function saveGoal() {
  const el = $('#goal-input'), err = $('#goal-err');
  if (!el) return;
  const v = el.value.trim(), n = Number(v);
  if (el.validity.badInput || v === '' || !Number.isFinite(n) || n <= 0) {
    err.textContent = 'Enter a goal above 0 lb.';
    err.hidden = false;
    el.classList.add('bad');
    el.focus();
    return;
  }
  S.setGoal(ui.goalEdit, n);
  ui.goalEdit = null;
  ui.goalPrefill = null;
  render();
}

// Small goal line on a workout's exercise card.
function goalNote(name) {
  const g = G.goalStatus(name);
  if (!g) return '';
  const tail = g.state === 'reached' ? ' · reached' : g.state === 'ready' ? ' · ready to test' : '';
  return `<div class="goal-note">${icon('target', 14)}1RM goal ${goalWeight(g.goal, g.added)}${tail}</div>`;
}

// After a set is saved: celebrate when this save is what reached the goal.
function checkGoal(name, before) {
  const g = G.goalStatus(name);
  if (!g || before === 'reached' || g.state !== 'reached') return;
  playGoalReached({
    lift: name, goalText: goalWeight(g.goal, g.added),
    onNewGoal: () => {
      ui.openGoal = { name, prefill: g.goal + 5 };
      ui.metric = 'e1rm';
      if (location.hash === '#/progress') { window.dispatchEvent(new HashChangeEvent('hashchange')); } else location.hash = '#/progress';
      setTimeout(() => $('#goal-input')?.focus(), 50);
    },
  });
}

function liftOptions(x) {
  const ordered = [...R.LIFTS.filter(l => l.muscle === x.muscle), ...R.LIFTS.filter(l => l.muscle !== x.muscle)];
  return `<option value="">Not ranked</option>${ordered.map(l =>
    `<option value="${l.id}" ${l.id === x.liftId ? 'selected' : ''}>Ranked as: ${esc(l.name)}</option>`).join('')}`;
}

// The picker starts with just its chosen option; the full list is added when it's touched or
// focused, before it opens. Otherwise Split was ~900 <option>s for 40 saved exercises, which
// made redrawing it slow. It looks the same.
function liftPicker(x) {
  if (!R.LIFTS.length) return '';
  const l = R.LIFTS.find(l => l.id === x.liftId);
  return `<select class="lift" data-action="link-lift" data-id="${x.id}" data-lazy aria-label="Ranked as">
    ${l ? `<option value="${l.id}" selected>Ranked as: ${esc(l.name)}</option>` : '<option value="">Not ranked</option>'}</select>`;
}
function fillLiftPicker(sel) {
  if (!(sel instanceof HTMLSelectElement) || !sel.matches('select.lift[data-lazy]')) return;
  const x = S.state.exercises.find(e => e.id === sel.dataset.id);
  if (!x) return;
  sel.innerHTML = liftOptions(x);
  sel.removeAttribute('data-lazy');
}
document.addEventListener('pointerdown', e => fillLiftPicker(e.target.closest?.('select')), true);
document.addEventListener('focusin', e => fillLiftPicker(e.target), true);

function splitView() {
  const split = S.activeSplit(), splits = S.state.splits;
  const next = S.upNext(), all = S.allMuscles(), last = split.days.length - 1;

  const splitCard = `<div class="card">
    <div class="muted">Active split</div>
    <select data-action="switch-split" aria-label="Switch split">${splits.map(s =>
      `<option value="${s.id}" ${s === split ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
    <input class="name" value="${esc(split.name)}" data-action="rename-split" data-id="${split.id}" aria-label="Split name">
    <div class="row"><button class="btn" data-action="add-split">+ New split</button>
    <button class="btn" data-action="del-split" ${splits.length < 2 ? 'disabled' : ''}>Delete split</button></div>
  </div>`;

  // Saved exercises grouped by muscle group (shared by all splits).
  const groups = [...new Set([...all, ...S.state.exercises.map(x => x.muscle)])]
    .filter(m => S.savedFor(m).length);
  const savedCard = `<div class="card"><h3>${withIcon('clipboard-list', 'Saved exercises')}</h3>
    <p class="muted">Shared by all splits. Renaming also renames logged workouts. Link an exercise to a lift to rank it.</p>
    ${groups.length ? groups.map(m => `<div class="muted saved-group"${T.muscleStyle(m)}>${esc(cap(m))}</div>
      ${S.savedFor(m).map(x => `<div class="saved"><input value="${esc(x.name)}" data-action="rename-saved" data-id="${x.id}" aria-label="Exercise name">
        <button class="icon" data-action="del-saved" data-id="${x.id}" aria-label="Delete saved exercise">✕</button></div>
        ${liftPicker(x)}`).join('')}`).join('')
      : empty('Exercises you add during a workout show up here.')}
  </div>`;

  const days = split.days.map((d, i) => `
    <div class="card">
      <div class="day-head"><span class="muted">Day ${i + 1}</span>${d === next ? '<span class="tag">Up next</span>'
        : `<button class="btn ghost small make-next" data-action="set-next" data-id="${d.id}">Make up next</button>`}
        <span class="spacer"></span>
        <button class="icon" data-action="move-day" data-id="${d.id}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move up">▲</button>
        <button class="icon" data-action="move-day" data-id="${d.id}" data-dir="1" ${i === last ? 'disabled' : ''} aria-label="Move down">▼</button>
        <button class="icon" data-action="del-day" data-id="${d.id}" aria-label="Delete day">✕</button></div>
      <input class="name" value="${esc(d.name)}" data-action="rename-day" data-id="${d.id}" aria-label="Day name">
      <div class="chips">${all.map(m => `<button class="chip${d.muscles.includes(m) ? ' on' : ''}"${T.muscleStyle(m)} aria-pressed="${d.muscles.includes(m)}" data-action="toggle-muscle" data-id="${d.id}" data-m="${esc(m)}">${esc(cap(m))}</button>`).join('')}</div>
    </div>`).join('');

  return `<h1>Your splits</h1>
    <p class="muted">Changes here affect future workouts, today's workout, and any you haven't ended. Earlier ended workouts never change.</p>
    ${splitCard}
    <h3>${withIcon('calendar-week', `Days in ${esc(split.name)}`)}</h3>
    ${days}
    <button class="btn primary add-day" data-action="add-day">+ Add day</button>
    ${savedCard}
    <div class="card"><h3>Custom muscle groups</h3>
      <div class="chips">${S.state.customMuscles.map(m => `<button class="chip" data-action="del-muscle" data-m="${esc(m)}">${esc(cap(m))} ✕</button>`).join('')}</div>
      <div class="row"><input id="new-muscle" placeholder="e.g. forearms"><button class="btn" data-action="add-muscle">Add</button></div>
    </div>`;
}

function settingsView() {
  return `<h1>Settings</h1>
    <p class="muted">All weights are in lb.</p>
    <div class="card"><h3>${withIcon('scale', 'Bodyweight')}</h3>
      <div class="set"><input type="number" inputmode="decimal" min="0" step="any" value="${S.state.bodyweight ?? ''}"
        placeholder="—" data-action="bodyweight" aria-label="Bodyweight" aria-describedby="bw-err"> lb</div>
      <div class="err" id="bw-err" role="alert" hidden></div>
      <p class="muted">Used for strength ranks, and for pull-ups and dips. Each workout keeps the bodyweight it was logged with: changing it here doesn't change past workouts. To fix one, change it on that workout's page.</p></div>
    <div class="card"><h3>${withIcon('users', 'Sex')}</h3>
      <div class="seg" role="radiogroup" aria-label="Sex">${['male', 'female'].map(v =>
        `<button class="${S.state.sex === v ? 'on' : ''}" role="radio" aria-checked="${S.state.sex === v}" data-action="sex" data-sex="${v}">${cap(v)}</button>`).join('')}</div>
      <p class="muted">Used only for the Where you rank card on Progress, which compares you with powerlifters of the same sex.</p></div>
    ${appColorCard()}
    <div class="card split"><div class="card-head"><span class="title">Rank-up animation</span></div>
      <div class="card-body"><p class="muted">Plays when a saved or edited set moves a lift up a rank. Preview it here; nothing is saved.</p>
        <select id="ru-to" aria-label="Preview rank">${R.RANKS.slice(1).map((n, i) =>
          `<option value="${i + 1}">${R.RANKS[i]} → ${n}</option>`).join('')}</select></div>
      <div class="card-foot"><div class="end"><button class="btn primary" data-action="preview-rankup">Preview rank-up</button></div></div></div>
    <div class="card"><label class="switch-row"><span class="title">Rank-up sound</span>
        <input type="checkbox" role="switch" class="switch" data-action="sound" ${S.soundOn() ? 'checked' : ''}></label>
      <p class="muted">Plays a level-up sound when you rank up. Turn it off to mute it.</p></div>
    <div class="card"><label class="switch-row"><span class="title">Good Boy</span>
        <input type="checkbox" role="switch" class="switch" data-action="good-boy" ${S.goodBoyOn() ? 'checked' : ''}></label>
      <p class="muted">Shows "Good Boy" when you rank up or set a new 1RM PR.</p></div>
    <div class="card"><h3>Backup</h3>
      <p class="muted">Your data lives only on this device. Export a backup regularly.</p>
      <div class="row"><button class="btn primary" data-action="export">${withIcon('download', 'Export backup', 18)}</button>
      <label class="btn">${withIcon('upload', 'Import backup', 18)}<input type="file" accept="application/json,.json" data-action="import" hidden></label></div>
      <p class="muted">${S.state.workouts.length} workouts logged.</p></div>
    <p class="muted app-version" id="app-version">App version …</p>
    <p class="muted credit">Exercise drawings from <a href="https://bryllim.github.io/workout-guide/" target="_blank" rel="noopener">Workout Guide</a>
      by Bryl Lim (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>, resized).
      Icons from <a href="https://tabler.io/icons" target="_blank" rel="noopener">Tabler Icons</a> (MIT).</p>`;
}

// App color: preset swatches, a rainbow swatch for any color, and Multi (a color per muscle group).
function appColorCard() {
  const t = T.theme, single = t.mode === 'single';
  const isPreset = T.PRESETS.some(([, c]) => c === t.accent);
  const swatch = (label, attrs, on, cls = '') => `<button class="swatch${cls}" ${attrs} role="radio" aria-checked="${on}" aria-label="${label}">
    ${on ? icon('check', 18) : ''}</button>`;
  const presets = T.PRESETS.map(([name, c]) => swatch(name, `data-action="color-preset" data-c="${c}" style="--sw:${c};--on-sw:${onColor(c)}"`, single && t.accent === c)).join('');
  const custom = swatch('Any color: open the color wheel', 'data-action="open-wheel" data-target="accent"', single && !isPreset, ' rainbow');
  const multiStops = Object.values(T.MUSCLE_DEFAULTS).join(',');
  const multi = swatch('Multi: a color per muscle group', `data-action="color-multi" style="--stops:${multiStops}"`, !single, ' multi');
  const muscles = single ? '' : `<p class="muted">Each muscle group's chips and headings use its own color. Buttons and tabs keep the main color
      (<button class="linkish" data-action="open-wheel" data-target="accent">change main color</button>).</p>
    <div class="muscle-colors">${S.allMuscles().map(m => `<button class="muscle-color" data-action="open-wheel" data-target="muscle" data-m="${esc(m)}">
      <span class="dot" style="background:${T.muscleColor(m)}"></span><span>${esc(cap(m))}</span></button>`).join('')}</div>`;
  const changed = !single || t.accent !== T.DEFAULT_ACCENT || Object.keys(t.muscles).length;
  return `<div class="card"><h3>${withIcon('palette', 'App color')}</h3>
    <div class="swatches" role="radiogroup" aria-label="App color">${presets}${custom}${multi}</div>
    <div class="swatch-labels muted">${single ? (isPreset ? T.PRESETS.find(([, c]) => c === t.accent)[0] : `Custom ${t.accent}`) : 'Multi'}</div>
    ${muscles}
    ${changed ? '<button class="btn ghost small reset" data-action="color-reset">Reset to default</button>' : ''}
  </div>`;
}
// Opens the color wheel for the main color or one muscle group. The app updates live while
// dragging; Done saves, Cancel / Esc / tapping outside puts everything back.
function colorWheel(d, fromRainbow) {
  const before = JSON.stringify(T.theme), m = d.m;
  const restore = () => { Object.assign(T.theme, JSON.parse(before)); T.applyTheme(); render(); };
  const live = hex => {
    if (d.target === 'muscle') T.theme.muscles[m] = hex;
    else { T.theme.accent = hex; if (fromRainbow) T.theme.mode = 'single'; }
    T.applyTheme();
    render();
  };
  const done = hex => { live(hex); T.saveTheme(); render(); };
  openWheel({
    title: d.target === 'muscle' ? `${cap(m)} color` : 'App color',
    color: d.target === 'muscle' ? T.muscleColor(m) : T.theme.accent,
    onChange: live, onDone: done, onCancel: restore,
    extra: d.target === 'muscle' && T.theme.muscles[m]
      ? { label: 'Use default', action: () => { delete T.theme.muscles[m]; T.saveTheme(); render(); } } : null,
  });
}
// Check mark color on a preset swatch: the same white-or-dark rule as the buttons.
const onColor = T.textOn;

// Ask the running service worker which version it is (shown at the bottom of Settings).
function showVersion() {
  const el = $('#app-version');
  if (!el) return;
  const ctl = navigator.serviceWorker?.controller;
  if (!ctl) { el.textContent = 'App version: not installed yet (online only)'; return; }
  const ch = new MessageChannel();
  const timer = setTimeout(() => { el.textContent = 'App version: unknown'; }, 1000);
  ch.port1.onmessage = e => { clearTimeout(timer); el.textContent = `App version ${e.data}`; };
  ctl.postMessage({ type: 'version' }, [ch.port2]);
}

// ---------- events ----------

document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el || el.matches('input, select')) return;
  const d = el.dataset, wid = workoutId();
  switch (d.action) {
    case 'start-today': {
      const w = S.confirmWorkout(S.today(), S.upNext().id);
      if (w) location.hash = `#/workout/${w.id}`;
      return;
    }
    case 'day': {
      const w = S.workoutOn(d.date);
      if (w) location.hash = `#/workout/${w.id}`;
      else if (!S.activeSplit().days.length) location.hash = '#/split';
      else ui.logDate = d.date;
      break;
    }
    case 'close-sheet': ui.logDate = null; break;
    case 'confirm-log': {
      const w = S.confirmWorkout(ui.logDate, $('#log-day').value);
      ui.logDate = null;
      if (w) { location.hash = `#/workout/${w.id}`; return; }
      break;
    }
    case 'cal-view':
      if (!CAL_VIEWS.includes(d.v)) return;
      ui.view = d.v;
      if (!inView(ui.selected)) ui.selected = inView(S.today()) ? S.today() : null;
      savePrefs();
      break;
    case 'pick-day': {
      ui.selected = d.date;
      render();
      // Bring the day's details into view (they sit under the grid, often below the fold).
      const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
      $('.day-panel')?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'nearest' });
      return;
    }
    case 'cal-move': {
      const dir = Number(d.dir) === -1 ? -1 : 1, a = ui.anchor;
      if (ui.view === 'month') {
        // Keep the day where possible, clamped to the target month's length.
        const last = new Date(a.getFullYear(), a.getMonth() + dir + 1, 0).getDate();
        ui.anchor = new Date(a.getFullYear(), a.getMonth() + dir, Math.min(a.getDate(), last));
      } else {
        ui.anchor = addDays(a, dir * (ui.view === 'day' ? 1 : 7));
      }
      if (!inView(ui.selected)) ui.selected = null;
      break;
    }
    case 'preview-rankup': {
      const to = Math.min(R.RANKS.length - 1, Math.max(1, Number($('#ru-to').value) || 1));
      playRankUp({ from: to - 1, to, lift: 'Preview', goodBoy: S.goodBoyOn(), sound: S.soundOn() });
      return;
    }

    case 'show-add': ui.adding = d.muscle; break;
    case 'cancel-add': ui.adding = null; break;
    case 'add-ex': {
      const name = $('#ex-name').value.trim();
      if (!name) return $('#ex-name').focus();
      // The typed name is one of the tiles (saved or preset): add that one, with its spelling and link.
      const same = [...el.closest('.add-ex').querySelectorAll('.pick-tile')].find(t => t.dataset.key === exerciseKey(name));
      if (same) { same.click(); return; }
      S.addExercise(wid, d.muscle, name);
      ui.adding = null;
      break;
    }
    case 'del-ex':
      ask({ title: 'Delete this exercise?', lines: ['Its sets in this workout are deleted too.'], ok: 'Delete', danger: true },
        () => S.deleteExercise(wid, d.ex));
      return;
    case 'add-set': {
      const ex = S.getWorkout(wid).exercises.find(x => x.id === d.ex);
      const repsEl = $(`#r-${d.ex}`), weightEl = $(`#w-${d.ex}`);
      const reps = readReps(repsEl);
      if (reps.error) { showSetError(d.ex, reps.error, repsEl); repsEl.focus(); return; }
      clearSetError(d.ex, repsEl);
      const weight = readWeight(weightEl, S.liftFor(ex));
      if (weight.error) { showSetError(d.ex, weight.error, weightEl); weightEl.focus(); return; }
      if (ui.asking) return;
      addSetChecked(wid, ex, reps.value, weight.value, repsEl, weightEl);
      return;
    }
    case 'del-set': S.deleteSet(wid, d.ex, Number(d.i)); break;
    case 'end-workout': {
      const w = S.getWorkout(wid);
      if (!w) return;
      const end = () => { S.endWorkout(wid); location.hash = `#/workout/${wid}/summary`; };
      if (w.exercises.some(e => e.sets.length)) end();
      else confirmDialog({ title: 'End workout with no sets?', lines: ['Nothing is logged in this workout yet.'], ok: 'End workout', cancel: 'Cancel' })
        .then(ok => { if (ok) end(); });
      return;
    }
    case 'del-workout':
      confirmDialog({ title: 'Delete this whole workout?', lines: ['Its exercises and sets are deleted too.'], ok: 'Delete', cancel: 'Cancel', danger: true })
        .then(ok => { if (ok) { S.deleteWorkout(wid); location.hash = '#/'; } });
      return;

    case 'metric': ui.metric = d.m; break;
    case 'rank-lift': ui.rankLift = d.l; break;
    case 'sex': S.setSex(d.sex); break;
    case 'goal-edit':
      ui.goalEdit = ui.exercise;
      ui.goalPrefill = null;
      render();
      $('#goal-input')?.focus();
      return;
    case 'goal-cancel': ui.goalEdit = null; break;
    case 'goal-save': saveGoal(); return;
    case 'goal-remove': {
      const name = ui.exercise;
      ask({ title: `Remove the 1RM goal for ${name}?`, lines: ['Your logged sets are kept.'], ok: 'Remove', danger: true },
        () => S.removeGoal(name));
      return;
    }

    case 'pick-saved':
      S.addExercise(wid, d.muscle, d.name);
      ui.adding = null;
      break;
    // A preset joins the workout and your saved exercises, linked to its rank lift if it has one.
    case 'pick-preset':
      S.addExercise(wid, d.muscle, d.name, d.lift || null);
      ui.adding = null;
      break;

    case 'add-split': S.addSplit(); break;
    case 'del-split': {
      const split = S.activeSplit();
      ask({ title: `Delete the split "${split.name}"?`, lines: ['Logged workouts and saved exercises are kept.'], ok: 'Delete', danger: true },
        () => S.deleteSplit(split.id));
      return;
    }
    case 'del-saved':
      ask({ title: 'Remove this saved exercise?', lines: ['It comes off your saved list. Logged workouts are kept.'], ok: 'Remove', danger: true },
        () => S.deleteSaved(d.id));
      return;

    case 'add-day': S.addDay(); break;
    case 'set-next': S.setUpNext(d.id); break;
    case 'move-day': S.moveDay(d.id, Number(d.dir)); break;
    case 'del-day':
      ask({ title: 'Delete this day from your split?', lines: ['Logged workouts are kept.'], ok: 'Delete', danger: true },
        () => S.deleteDay(d.id));
      return;
    case 'toggle-muscle': S.toggleDayMuscle(d.id, d.m); break;
    case 'add-muscle': S.addCustomMuscle($('#new-muscle').value); break;
    case 'del-muscle':
      ask({ title: `Remove "${cap(d.m)}"?`, lines: ['It comes off the list and off your split days. Logged workouts are kept.'], ok: 'Remove', danger: true },
        () => S.removeCustomMuscle(d.m));
      return;

    case 'export': exportBackup(); return;

    case 'color-preset':
      T.theme.mode = 'single';
      T.theme.accent = d.c;
      T.saveTheme();
      break;
    case 'color-multi':
      T.theme.mode = 'multi';
      T.saveTheme();
      break;
    case 'color-reset':
      ask({ title: 'Reset the app color?', lines: ['Goes back to purple, and every muscle group gets its default color.'], ok: 'Reset' },
        () => T.resetTheme());
      return;
    case 'open-wheel': colorWheel(d, el.closest('.swatch.rainbow') !== null); return;
    default: return;
  }
  render();
});

// Inputs save on change without re-rendering, so a tap on another button isn't lost.
document.addEventListener('change', e => {
  const el = e.target, d = el.dataset;
  switch (d.action) {
    case 'edit-set': {
      // A rejected edit saves nothing; the typed text stays so it can be fixed.
      const wid = workoutId(), ex = S.getWorkout(wid).exercises.find(x => x.id === d.ex);
      const read = d.f === 'reps' ? readReps(el) : readWeight(el, S.liftFor(ex));
      if (read.error) { showSetError(d.ex, read.error, el); break; }
      if (ui.asking) break;
      editSetChecked(wid, ex, Number(d.i), d.f, read.value, el);
      break;
    }
    case 'rename-day':
      if (el.value.trim()) S.renameDay(d.id, el.value.trim());
      else el.value = S.activeSplit().days.find(x => x.id === d.id).name;
      break;
    case 'switch-split': S.switchSplit(el.value); render(); break;
    case 'rename-split':
      if (el.value.trim()) {
        S.renameSplit(d.id, el.value.trim());
        $(`[data-action="switch-split"] option[value="${d.id}"]`).textContent = el.value.trim();
      }
      else el.value = S.activeSplit().name;
      break;
    case 'rename-saved': {
      const ex = S.state.exercises.find(x => x.id === d.id), name = el.value.trim();
      if (!name || name === ex.name) { el.value = ex.name; break; }
      const usedIn = S.nameTakenElsewhere(d.id, name);
      if (usedIn) {
        el.value = ex.name;
        notice('Name already used', [`"${name}" is already used in ${cap(usedIn)}. Choose a different name so their history stays separate.`]);
        break;
      }
      confirmDialog({ title: `Rename "${ex.name}" to "${name}"?`, lines: ['Logged workouts will use the new name too.'], ok: 'Rename', cancel: 'Cancel' })
        .then(ok => { if (ok) { S.renameSaved(d.id, name); render(); } else el.value = ex.name; });
      break;
    }
    case 'pick-ex': ui.exercise = el.value; ui.goalEdit = null; render(); break;
    case 'link-lift': S.linkSaved(d.id, el.value); break;
    case 'good-boy': S.setGoodBoy(el.checked); break;
    case 'sound': S.setSound(el.checked); break;
    case 'bodyweight': {
      // Blank clears it on purpose. Anything else must be a number above 0; otherwise
      // the saved bodyweight is kept and the box shows it again.
      const v = el.value.trim(), n = Number(v), err = $('#bw-err');
      const bad = el.validity.badInput || (v !== '' && !(Number.isFinite(n) && n > 0));
      err.hidden = !bad;
      el.classList.toggle('bad', bad);
      if (bad) {
        err.textContent = 'Bodyweight must be a number above 0. Your saved bodyweight was kept.';
        el.value = S.state.bodyweight ?? '';
        break;
      }
      S.setBodyweight(v === '' ? null : n);
      break;
    }
    case 'workout-bw': {
      // Fixes this workout's bodyweight only. Must be a number above 0; otherwise the workout
      // keeps its bodyweight and the box shows it again. Never plays a rank-up.
      const w = S.getWorkout(workoutId()), v = el.value.trim(), n = Number(v), err = $('#wbw-err');
      if (!w) break;
      const bad = el.validity.badInput || !(Number.isFinite(n) && n > 0) || v === '';
      err.hidden = !bad;
      el.classList.toggle('bad', bad);
      if (bad) {
        err.textContent = "This workout's bodyweight must be a number above 0. It was kept.";
        el.value = w.bodyweight ?? '';
        break;
      }
      if (n !== w.bodyweight) { S.setWorkoutBodyweight(w.id, n); render(); }
      break;
    }
    case 'import': importBackup(el.files[0]); el.value = ''; break;
  }
});

// Live "last time" preview while typing an exercise name.
document.addEventListener('input', e => {
  if (e.target.id !== 'ex-name') return;
  filterExercisePicker(e.target);
  const w = S.getWorkout(workoutId()), last = S.lastTime(e.target.value, w.date), box = $('#ex-preview');
  box.hidden = !last;
  if (last) box.textContent = `Last time (${niceDate(last.date)}): ${last.sets.map(setText).join(', ')}`;
});

document.addEventListener('keydown', e => {
  // Esc closes the Log workout sheet, like the popups.
  if (e.key === 'Escape' && ui.logDate && !document.querySelector('.dialog-wrap')) { ui.logDate = null; render(); return; }
  if (e.target.id === 'goal-input') {
    if (e.key === 'Enter') { e.preventDefault(); saveGoal(); }
    if (e.key === 'Escape') { ui.goalEdit = null; render(); }
    return;
  }
  if (e.key !== 'Enter') return;
  if (e.target.id === 'ex-name') $('[data-action="add-ex"]').click();
  if (e.target.id === 'new-muscle') $('[data-action="add-muscle"]').click();
});

// ---------- backup ----------

function exportBackup() {
  const blob = new Blob([S.exportJSON()], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `LIFTS-${S.today()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function importBackup(file) {
  if (!file) return;
  try {
    const text = await file.text();
    const incoming = S.checkBackup(text); // fail before asking if it isn't a valid backup
    const n = incoming.workouts.length;
    const ok = await confirmDialog({ title: 'Replace all your data with this backup?',
      lines: [`The backup has ${n} workout${n === 1 ? '' : 's'}. Everything in the app now is replaced by it. Export a backup first if you might want it back.`],
      ok: 'Replace', cancel: 'Cancel', danger: true });
    if (!ok) return;
    S.importJSON(text);
    render();
    notice('Backup imported', [`${S.state.workouts.length} workout${S.state.workouts.length === 1 ? '' : 's'} loaded.`]);
  } catch (err) {
    notice('Import failed', [err instanceof SyntaxError ? "This file isn't a workout backup. Choose a .json file exported from this app." : err.message]);
  }
}

// ---------- start ----------

navigator.storage?.persist?.();
if ('serviceWorker' in navigator) {
  // A new version reloads open pages itself (see sw.js); just refresh the version line.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (location.hash.startsWith('#/settings')) showVersion();
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => reg.update()).catch(() => {});
  // Once the app is up and idle, have the service worker download the drawings for offline use:
  // yours first, then all the others. They aren't part of the first load. With data saver on,
  // only yours.
  navigator.serviceWorker.ready.then(reg => setTimeout(() => {
    const keys = new Set([...S.state.exercises.map(x => [x.name, x.liftId]),
      ...S.state.workouts.flatMap(w => w.exercises.map(e => [e.name, savedEntry(e.muscle, e.name)?.liftId]))].map(JSON.stringify));
    const urls = [...new Set([...keys].map(k => drawingFor(...JSON.parse(k))).filter(Boolean))].map(drawingUrl);
    const all = !navigator.connection?.saveData;
    if (urls.length || all) reg.active?.postMessage({ type: 'warm-drawings', urls, all });
  }, 3000)).catch(() => {});
}

// ---------- page swiping ----------

// A swipe that stopped on another page: go there through the hash, like a tab tap.
const pager = createPager({
  root: $('#pager'), nav: $('nav'), tabs: navLinks, highlight: $('.nav-hl'), start: cur,
  onSettle: i => {
    if (i === cur) return;
    document.activeElement?.blur?.();   // a half-typed field saves while its page is still current
    location.hash = routes[TABS[i]];
  },
});

// Tapping a tab slides to that page as you left it; the newest tap or swipe always wins.
// Tapping the tab of the page that's showing works as before (Calendar while a workout is open
// goes back to the calendar).
navLinks.forEach((a, j) => a.addEventListener('click', e => {
  e.preventDefault();
  const home = j ? `#/${TABS[j]}` : '#/';
  if (j === cur) {
    // The pages are still moving (a swipe away from this page is snapping): slide back instead.
    if (pager.busy || pager.page !== j) { pager.goTo(j); return; }
    if ((location.hash || '#/') !== home) location.hash = home;
    return;
  }
  document.activeElement?.blur?.();   // a half-typed field saves while its page is still current
  location.hash = routes[TABS[j]];
}));

// Coming back after the phone locked (or the app was in the background): a swipe or touch that was
// under way never finished, and timers and animations were paused. Forget the swipe, rebuild the
// page scroller (iOS can leave it thinking a drag is still going, so taps on the pages do nothing
// while the bottom bar still works), and let paused celebrations catch up. Popups, sheets, typed
// text and saved data are left as they are. A cancelled touch only drops the swipe state.
function resume() {
  const i = pager.reset();
  if (i !== cur) { document.activeElement?.blur?.(); location.hash = routes[TABS[i]]; }
  if (!document.querySelector('.rankup, .prup, .goalup')) document.body.classList.remove('ru-open');
  rankUpCatchUp();
  prCatchUp();
  goalCatchUp();
  scheduleRefresh();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) resume(); });
window.addEventListener('pageshow', resume);
window.addEventListener('focus', resume);
document.addEventListener('touchcancel', () => pager.cancelTouch(), { capture: true, passive: true });

setCurrent(cur);
render();
