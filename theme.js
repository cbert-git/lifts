// App color, remembered on this device only (localStorage 'wt-theme', separate from workout
// data and backups). The chosen color replaces the purple accent; rank badges, red delete
// buttons and warnings keep their own colors.
//
// Stored: { mode: 'single' | 'multi', accent: '#rrggbb', muscles: { chest: '#rrggbb', ... },
//           css: { '--accent': ..., '--on-accent': ... } }
// `css` is what index.html applies before the first paint, so the page never flashes purple.

const KEY = 'wt-theme';
export const DEFAULT_ACCENT = '#6D6BF9';
export const PRESETS = [
  ['Purple', DEFAULT_ACCENT], ['Blue', '#2F6FE4'], ['Green', '#22C55E'], ['Yellow', '#FACC15'], ['Red', '#D93F45'],
];
// Multi: one color per preset muscle group. Kept clear of the danger red and the rank colors.
export const MUSCLE_DEFAULTS = {
  chest: '#F97316', back: '#3B82F6', shoulders: '#A78BFA', biceps: '#22C55E', triceps: '#14B8A6',
  quads: '#EAB308', hamstrings: '#EC4899', glutes: '#C084FC', calves: '#84CC16', abs: '#06B6D4',
};
const BG = '#1D1D1F', CARD = '#3E3D40', DARK_TEXT = '#1D1D1F';
const HEX = /^#[0-9a-f]{6}$/i;

// ---------- color math ----------

const toRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const toHex = rgb => `#${rgb.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
function luminance(hex) {
  const [r, g, b] = toRgb(hex).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
function toHsl(hex) {
  const [r, g, b] = toRgb(hex).map(v => v / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function fromHsl(h, s, l) {
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  return toHex([0, 8, 4].map(n => 255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))));
}
// HSV (the color wheel) to hex. h 0–360, s and v 0–1.
export function hsvToHex(h, s, v) {
  const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return toHex([f(5), f(3), f(1)].map(x => x * 255));
}
export function hexToHsv(hex) {
  const [r, g, b] = toRgb(hex).map(x => x / 255), max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, max ? d / max : 0, max];
}

// Lighten (keeping the hue) until the color stands out from the page and the cards.
// Normal picks, including the default purple, pass unchanged; very dark ones are lifted.
function visible(hex, minBg = 3, minCard = 2) {
  let [h, s, l] = toHsl(hex), out = hex;
  while ((contrast(out, BG) < minBg || contrast(out, CARD) < minCard) && l < 1) {
    l = Math.min(1, l + 0.01);
    out = fromHsl(h, s, l);
  }
  return out;
}
// White text when it reads well on the color (the default purple gets white, as before),
// otherwise whichever of white and dark reads better.
export function textOn(hex) {
  const w = contrast('#FFFFFF', hex), d = contrast(DARK_TEXT, hex);
  return w >= 4 || w >= d ? '#FFFFFF' : DARK_TEXT;
}

// ---------- state ----------

function load() {
  try {
    const t = JSON.parse(localStorage.getItem(KEY)) || {};
    const muscles = {};
    for (const [m, c] of Object.entries(t.muscles || {})) if (HEX.test(c)) muscles[m] = c.toUpperCase();
    return { mode: t.mode === 'multi' ? 'multi' : 'single', accent: HEX.test(t.accent) ? t.accent.toUpperCase() : DEFAULT_ACCENT, muscles };
  } catch {
    return { mode: 'single', accent: DEFAULT_ACCENT, muscles: {} };
  }
}
export const theme = load();

function cssVars() {
  const a = visible(theme.accent);
  return { '--accent': a, '--on-accent': textOn(a) };
}
// Puts the current colors on the page (live while dragging; nothing is saved).
export function applyTheme() {
  for (const [k, v] of Object.entries(cssVars())) document.documentElement.style.setProperty(k, v);
}
// Goes up on every saved theme change, so other pages redraw with the new colors.
export let rev = 0;

export function saveTheme() {
  rev++;
  localStorage.setItem(KEY, JSON.stringify({ ...theme, css: cssVars() }));
  applyTheme();
}
export function resetTheme() {
  Object.assign(theme, { mode: 'single', accent: DEFAULT_ACCENT, muscles: {} });
  saveTheme();
}

// A muscle group's chosen or default color. Custom groups get a steady color from their name.
export function muscleColor(m) {
  if (theme.muscles[m]) return theme.muscles[m];
  if (MUSCLE_DEFAULTS[m]) return MUSCLE_DEFAULTS[m];
  let hash = 0;
  for (const ch of m) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return fromHsl(hash % 360, 0.65, 0.6);
}
// Inline style for a muscle chip or heading in Multi mode ('' otherwise).
export function muscleStyle(m) {
  if (theme.mode !== 'multi') return '';
  const c = visible(muscleColor(m)), text = visible(c, 4.5, 3);
  return ` style="--m:${c};--on-m:${textOn(c)};--m-text:${text}"`;
}
