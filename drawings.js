// Exercise drawings from Workout Guide by Bryl Lim (CC BY-SA 4.0, see assets/drawings/README.md).
// Each name below has assets/drawings/<slug>.png: that exercise's frame 2, downscaled to 192 px.
// Saved names are matched to drawings by exact name after expanding gym shorthand. When
// nothing matches confidently, the app shows a barbell icon rather than a guess.
import { icon } from './icons.js';
import { PRESET_DRAWING } from './presets.js';

const DRAWINGS = [
  ['ab-wheel', 'Ab Wheel Rollout'],
  ['archer-push-up', 'Archer Push-up'],
  ['arnold-press', 'Arnold Press'],
  ['assisted-chin-up', 'Assisted Chin-up'],
  ['assisted-dip', 'Assisted Dip'],
  ['assisted-pistol-squat', 'Assisted Pistol Squat'],
  ['assisted-pull-up', 'Assisted Pull-up'],
  ['back-extension', 'Back Extension'],
  ['barbell-glute-bridge', 'Barbell Glute Bridge'],
  ['barbell-row', 'Barbell Row'],
  ['belt-squat', 'Belt Squat'],
  ['bench-dip', 'Bench Dip'],
  ['bench-press', 'Bench Press'],
  ['bent-over-rear-delt-raise', 'Bent-Over Rear Delt Raise'],
  ['bicep-curl', 'Bicep Curl'],
  ['bicycle-crunch', 'Bicycle Crunch'],
  ['bird-dog', 'Bird Dog'],
  ['bodyweight-squat', 'Bodyweight Squat'],
  ['bulgarian-split-squat', 'Bulgarian Split Squat'],
  ['cable-crunch', 'Cable Crunch'],
  ['cable-curl', 'Cable Curl'],
  ['cable-fly', 'Cable Fly'],
  ['cable-front-raise', 'Cable Front Raise'],
  ['cable-kickback', 'Cable Kickback'],
  ['cable-lateral-raise', 'Cable Lateral Raise'],
  ['cable-pull-through', 'Cable Pull-Through'],
  ['cable-rear-delt-fly', 'Cable Rear Delt Fly'],
  ['cable-standing-hip-abduction', 'Cable Standing Hip Abduction'],
  ['cable-standing-hip-adduction', 'Cable Standing Hip Adduction'],
  ['cable-woodchop', 'Cable Woodchop'],
  ['calf-raise', 'Calf Raise'],
  ['captains-chair-knee-raise', 'Captain\'s Chair Knee Raise'],
  ['chair-dip', 'Chair Dip'],
  ['chest-dip', 'Chest Dip'],
  ['chest-supported-row', 'Chest Supported Row'],
  ['chin-up', 'Chin-up'],
  ['clamshell', 'Clamshell'],
  ['close-grip-bench-press', 'Close-Grip Bench Press'],
  ['close-grip-lat-pulldown', 'Close-Grip Lat Pulldown'],
  ['commando-pull-up', 'Commando Pull-up'],
  ['concentration-curl', 'Concentration Curl'],
  ['cossack-squat', 'Cossack Squat'],
  ['crunch', 'Crunch'],
  ['curtsy-lunge', 'Curtsy Lunge'],
  ['dead-bug', 'Dead Bug'],
  ['deadlift', 'Deadlift'],
  ['decline-bench-press', 'Decline Bench Press'],
  ['decline-dumbbell-press', 'Decline Dumbbell Press'],
  ['decline-push-up', 'Decline Push-up'],
  ['decline-sit-up', 'Decline Sit-Up'],
  ['deficit-reverse-lunge', 'Deficit Reverse Lunge'],
  ['diamond-push-up', 'Diamond Push-up'],
  ['dip', 'Dip'],
  ['donkey-calf-raise', 'Donkey Calf Raise'],
  ['donkey-kick', 'Donkey Kick'],
  ['doorway-row', 'Doorway Row'],
  ['drag-curl', 'Drag Curl'],
  ['dragon-flag', 'Dragon Flag'],
  ['dumbbell-bench-press', 'Dumbbell Bench Press'],
  ['dumbbell-bent-over-row', 'Dumbbell Bent Over Row'],
  ['dumbbell-curtsy-lunge', 'Dumbbell Curtsy Lunge'],
  ['dumbbell-fly', 'Dumbbell Fly'],
  ['dumbbell-glute-bridge', 'Dumbbell Glute Bridge'],
  ['dumbbell-hip-thrust', 'Dumbbell Hip Thrust'],
  ['dumbbell-lateral-lunge', 'Dumbbell Lateral Lunge'],
  ['dumbbell-overhead-tricep-extension', 'Dumbbell Overhead Tricep Extension'],
  ['dumbbell-romanian-deadlift', 'Dumbbell Romanian Deadlift'],
  ['dumbbell-shrug', 'Dumbbell Shrug'],
  ['dumbbell-side-bend', 'Dumbbell Side Bend'],
  ['dumbbell-skull-crusher', 'Two Dumbbell Skullcrusher'],
  ['dumbbell-sumo-deadlift', 'Dumbbell Sumo Deadlift'],
  ['dumbbell-sumo-squat', 'Dumbbell Sumo Squat'],
  ['explosive-push-up', 'Explosive Push-up'],
  ['ez-bar-curl', 'EZ-Bar Curl'],
  ['face-pull', 'Face Pull'],
  ['feet-elevated-pike-push-up', 'Feet-Elevated Pike Push-up'],
  ['fire-hydrant', 'Fire Hydrant'],
  ['forward-lunge', 'Forward Lunge'],
  ['frog-pump', 'Frog Pump'],
  ['front-foot-elevated-split-squat', 'Front-Foot Elevated Split Squat'],
  ['front-raise', 'Front Raise'],
  ['front-squat', 'Front Squat'],
  ['glute-bridge', 'Glute Bridge'],
  ['glute-bridge-march', 'Glute Bridge March'],
  ['glute-focused-back-extension', 'Glute-Focused Back Extension'],
  ['goblet-squat', 'Goblet Squat'],
  ['good-morning', 'Good Morning'],
  ['hack-squat', 'Hack Squat'],
  ['half-kneeling-pallof-press', 'Half-Kneeling Pallof Press'],
  ['hammer-curl', 'Hammer Curl'],
  ['handstand-push-up', 'Handstand Push-up'],
  ['hanging-knee-raise', 'Hanging Knee Raise'],
  ['hanging-leg-raise', 'Hanging Leg Raise'],
  ['heel-elevated-goblet-squat', 'Heel-Elevated Goblet Squat'],
  ['heel-tap', 'Heel Tap'],
  ['hindu-push-up', 'Hindu Push-up'],
  ['hip-abduction-machine', 'Hip Abduction Machine'],
  ['hip-adduction-machine', 'Hip Adduction Machine'],
  ['hip-airplane', 'Hip Airplane'],
  ['hip-thrust', 'Hip Thrust'],
  ['hollow-rock', 'Hollow Rock'],
  ['inchworm', 'Inchworm'],
  ['incline-bench-press', 'Incline Bench Press'],
  ['incline-cable-fly', 'Incline Cable Fly'],
  ['incline-dumbbell-curl', 'Incline Dumbbell Curl'],
  ['incline-dumbbell-press', 'Incline Dumbbell Press'],
  ['incline-push-up', 'Incline Push-up'],
  ['inverted-row', 'Inverted Row'],
  ['jump-squat', 'Jump Squat'],
  ['kettlebell-romanian-deadlift', 'Kettlebell Romanian Deadlift'],
  ['kettlebell-swing', 'Kettlebell Swing'],
  ['knee-push-up', 'Knee Push-up'],
  ['l-sit-pull-up', 'L-Sit Pull-up'],
  ['landmine-press', 'Landmine Press'],
  ['landmine-romanian-deadlift', 'Landmine Romanian Deadlift'],
  ['landmine-squat', 'Landmine Squat'],
  ['lat-pulldown', 'Lat Pulldown'],
  ['lateral-lunge', 'Lateral Lunge'],
  ['lateral-raise', 'Lateral Raise'],
  ['leg-curl', 'Leg Curl'],
  ['leg-extension', 'Leg Extension'],
  ['leg-press', 'Leg Press'],
  ['leg-press-calf-raise', 'Leg Press Calf Raise'],
  ['lying-hamstring-walkout', 'Lying Hamstring Walkout'],
  ['lying-leg-curl', 'Lying Leg Curl'],
  ['lying-leg-raise', 'Lying Leg Raise'],
  ['machine-chest-press', 'Machine Chest Press'],
  ['machine-glute-kickback', 'Machine Glute Kickback'],
  ['machine-lateral-raise', 'Machine Lateral Raise'],
  ['machine-row', 'Machine Row'],
  ['machine-shoulder-press', 'Machine Shoulder Press'],
  ['meadows-row', 'Meadows Row'],
  ['negative-pull-up', 'Negative Pull-up'],
  ['neutral-grip-pull-up', 'Neutral-Grip Pull-up'],
  ['nordic-hamstring-curl', 'Nordic Hamstring Curl'],
  ['one-arm-dumbbell-row', 'One-Arm Dumbbell Row'],
  ['overhead-press', 'Overhead Press'],
  ['overhead-tricep-extension', 'Overhead Tricep Extension'],
  ['pallof-press', 'Pallof Press'],
  ['pec-deck', 'Pec Deck'],
  ['pendlay-row', 'Pendlay Row'],
  ['pike-push-up', 'Pike Push-up'],
  ['pistol-squat', 'Pistol Squat'],
  ['plank-shoulder-tap', 'Plank Shoulder Tap'],
  ['plate-front-raise', 'Plate Front Raise'],
  ['preacher-curl', 'Preacher Curl'],
  ['prone-t-raise', 'Prone T Raise'],
  ['prone-y-raise', 'Prone Y Raise'],
  ['pull-up', 'Pull-up'],
  ['push-press', 'Push Press'],
  ['push-up', 'Push-up'],
  ['push-up-shoulder-tap', 'Push-up Shoulder Tap'],
  ['rack-pull', 'Rack Pull'],
  ['rear-delt-fly', 'Rear Delt Fly'],
  ['reverse-crunch', 'Reverse Crunch'],
  ['reverse-curl', 'Reverse Curl'],
  ['reverse-hyperextension', 'Reverse Hyperextension'],
  ['reverse-lunge', 'Reverse Lunge'],
  ['reverse-pec-deck', 'Reverse Pec Deck'],
  ['reverse-snow-angel', 'Reverse Snow Angel'],
  ['romanian-deadlift', 'Romanian Deadlift'],
  ['rope-hammer-curl', 'Rope Hammer Curl'],
  ['rope-tricep-pushdown', 'Rope Tricep Pushdown'],
  ['russian-twist', 'Russian Twist'],
  ['scapular-pull-up', 'Scapular Pull-up'],
  ['scapular-push-up', 'Scapular Push-up'],
  ['seated-calf-raise', 'Seated Calf Raise'],
  ['seated-dumbbell-press', 'Dumbbell Seated Shoulder Press'],
  ['seated-knee-tuck', 'Seated Knee Tuck'],
  ['seated-leg-curl', 'Seated Leg Curl'],
  ['seated-row', 'Seated Cable Row'],
  ['shrimp-squat', 'Shrimp Squat'],
  ['shrug', 'Barbell Shrug'],
  ['side-lying-hip-abduction', 'Side-Lying Hip Abduction'],
  ['side-lying-leg-raise', 'Side-Lying Leg Raise'],
  ['side-plank-hip-dip', 'Side Plank Hip Dip'],
  ['single-arm-cable-row', 'Single-Arm Cable Row'],
  ['single-arm-dumbbell-tricep-extension', 'Single Arm Dumbbell Tricep Extension'],
  ['single-dumbbell-skullcrusher', 'Single Dumbbell Skullcrusher'],
  ['single-leg-box-squat', 'Single-Leg Box Squat'],
  ['single-leg-calf-raise', 'Single-Leg Calf Raise'],
  ['single-leg-glute-bridge', 'Single-Leg Glute Bridge'],
  ['single-leg-romanian-deadlift', 'Single-Leg Romanian Deadlift'],
  ['sissy-squat', 'Sissy Squat'],
  ['skater-squat', 'Skater Squat'],
  ['skull-crusher', 'Skull Crusher'],
  ['smith-machine-bench-press', 'Smith Machine Bench Press'],
  ['smith-machine-bulgarian-split-squat', 'Smith Machine Bulgarian Split Squat'],
  ['smith-machine-hip-thrust', 'Smith Machine Hip Thrust'],
  ['smith-machine-reverse-lunge', 'Smith Machine Reverse Lunge'],
  ['smith-machine-romanian-deadlift', 'Smith Machine Romanian Deadlift'],
  ['smith-machine-split-squat', 'Smith Machine Split Squat'],
  ['smith-machine-squat', 'Smith Machine Squat'],
  ['spider-curl', 'Spider Curl'],
  ['split-squat', 'Split Squat'],
  ['squat', 'Squat'],
  ['stability-ball-hamstring-curl', 'Stability Ball Hamstring Curl'],
  ['standing-calf-raise', 'Standing Calf Raise'],
  ['standing-dumbbell-press', 'Standing Dumbbell Press'],
  ['step-down', 'Step-Down'],
  ['step-up', 'Step-Up'],
  ['straight-arm-pulldown', 'Straight-Arm Pulldown'],
  ['sumo-deadlift', 'Sumo Deadlift'],
  ['superman', 'Superman'],
  ['t-bar-row', 'T-Bar Row'],
  ['toe-touch', 'Toe Touch'],
  ['towel-hamstring-curl', 'Towel Hamstring Curl'],
  ['towel-pull-up', 'Towel Pull-up'],
  ['towel-row', 'Towel Row'],
  ['trap-bar-deadlift', 'Trap Bar Deadlift'],
  ['tricep-kickback', 'Tricep Kickback'],
  ['tricep-pushdown', 'Tricep Pushdown'],
  ['typewriter-push-up', 'Typewriter Push-up'],
  ['upright-row', 'Upright Row'],
  ['v-up', 'V-Up'],
  ['walking-lunge', 'Walking Lunge'],
  ['wall-handstand-push-up', 'Wall Handstand Push-up'],
  ['wall-push-up', 'Wall Push-up'],
  ['wall-walk', 'Wall Walk'],
  ['weighted-chin-up', 'Weighted Chin-up'],
  ['weighted-crunch', 'Weighted Crunch'],
  ['weighted-dip', 'Weighted Dip'],
  ['weighted-pull-up', 'Weighted Pull-up'],
  ['weighted-push-up', 'Weighted Push-up'],
  ['weighted-russian-twist', 'Weighted Russian Twist'],
  ['wide-grip-lat-pulldown', 'Wide-Grip Lat Pulldown'],
  ['wide-push-up', 'Wide Push-up'],
  ['wrist-curl', 'Wrist Curl'],
  ['wrist-extension', 'Wrist Extension'],
];

// Gym shorthand and spelling variants, word by word.
const WORDS = {
  db: 'dumbbell', dbs: 'dumbbell', dumbell: 'dumbbell', bb: 'barbell', kb: 'kettlebell', ezbar: 'ez bar',
  rdl: 'romanian deadlift', dl: 'deadlift', ohp: 'overhead press', bss: 'bulgarian split squat',
  sl: 'single leg', oh: 'overhead', ext: 'extension', inc: 'incline', incl: 'incline', dec: 'decline',
  cg: 'close grip', wg: 'wide grip', hex: 'trap', skullcrusher: 'skull crusher', flye: 'fly', calve: 'calf', bw: 'bodyweight', ups: 'up',
};
// Common names for the same movement (after expanding shorthand). Only clear-cut ones.
const ALIASES = {
  'military press': 'overhead-press', 'barbell overhead press': 'overhead-press', 'barbell shoulder press': 'overhead-press',
  'bent over row': 'barbell-row', 'barbell bent over row': 'barbell-row', 'cable row': 'seated-row',
  'back squat': 'squat', 'barbell back squat': 'squat', 'lunge': 'forward-lunge', 'hamstring curl': 'leg-curl',
  'side raise': 'lateral-raise', 'side lateral raise': 'lateral-raise', 'lat raise': 'lateral-raise',
  'dumbbell lateral raise': 'lateral-raise', 'pec fly': 'pec-deck', 'machine fly': 'pec-deck', 'chest press': 'machine-chest-press',
  'rope pushdown': 'rope-tricep-pushdown', 'flat dumbbell press': 'dumbbell-bench-press', 'dumbbell bicep curl': 'bicep-curl',
  'dumbbell curl': 'bicep-curl', 'barbell curl': 'ez-bar-curl', 'reverse ez bar curl': 'ez-bar-curl', 'shoulder press': 'overhead-press', 'dumbbell row': 'one-arm-dumbbell-row', 'tricep dip': 'dip', 'parallel bar dip': 'dip', 'barbell hip thrust': 'hip-thrust',
};
// Lifts linked for ranks, when the name itself doesn't match.
const BY_LIFT = {
  bench_press: 'bench-press', incline_bench_press: 'incline-bench-press', dumbbell_bench_press: 'dumbbell-bench-press',
  incline_dumbbell_press: 'incline-dumbbell-press', shoulder_press: 'overhead-press', dumbbell_shoulder_press: 'seated-dumbbell-press',
  lateral_raise: 'lateral-raise', tricep_pushdown: 'tricep-pushdown', dips: 'dip', deadlift: 'deadlift',
  bent_over_row: 'barbell-row', seated_cable_row: 'seated-row', lat_pulldown: 'lat-pulldown', pull_ups: 'pull-up',
  barbell_curl: 'ez-bar-curl', dumbbell_curl: 'bicep-curl', squat: 'squat', leg_press: 'leg-press', leg_extension: 'leg-extension',
  romanian_deadlift: 'romanian-deadlift', lying_leg_curl: 'lying-leg-curl',
};

// One word to its singular form ("raises" → "raise", "flies" → "fly", "presses" → "press").
function singular(w) {
  if (w.length <= 3) return w;
  if (/sses$/.test(w)) return w.slice(0, -2);
  if (/(ch|sh|x)es$/.test(w)) return w.slice(0, -2);
  if (/ies$/.test(w)) return `${w.slice(0, -3)}y`;
  if (/[^su]s$/.test(w)) return w.slice(0, -1);
  return w;
}

// Lowercase words with shorthand expanded and plurals removed.
function words(name) {
  const raw = String(name).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  const out = [];
  raw.forEach((w, i) => {
    w = singular(w);
    if (w === 'ez' && raw[i + 1] !== 'bar') w = 'ez bar';
    else if (w === 'smith' && raw[i + 1] !== 'machine') w = 'smith machine';
    else if (Object.hasOwn(WORDS, w)) w = WORDS[w];
    if (w) out.push(...w.split(' '));
  });
  // "Close grip bench" means the press.
  if (out.at(-1) === 'bench' && out.length > 1) out.push('press');
  return out;
}

const compact = ws => ws.join('');
const sorted = ws => [...ws].sort().join(' ');
const BY_KEY = new Map(), BY_SORTED = new Map();
// File names first, then display names ("Seated Cable Row" for seated-row); the first one wins.
for (const ws of [s => s.split('-'), (s, t) => words(t)]) {
  for (const [slug, title] of DRAWINGS) {
    const w = ws(slug, title);
    if (!BY_KEY.has(compact(w))) BY_KEY.set(compact(w), slug);
    if (!BY_SORTED.has(sorted(w))) BY_SORTED.set(sorted(w), slug);
  }
}
const ALIAS_KEY = new Map(Object.entries(ALIASES).map(([k, v]) => [compact(words(k)), v]));

// Ways to read a name, most literal first: as typed, then without words that don't change the
// drawing ("barbell" is the default for a bench press, "flat", "standing", a note in brackets).
function readings(name) {
  const base = words(name), out = [base];
  const noNote = words(String(name).replace(/\([^)]*\)/g, ' '));
  const drop = (ws, w) => ws.filter(x => x !== w);
  for (const w of ['barbell', 'flat', 'standing', 'bodyweight']) out.push(drop(noNote, w));
  out.splice(1, 0, noNote);
  if (noNote.includes('dumbbell') && noNote.includes('press')) out.push(drop(noNote, 'bench'));
  return out.filter(ws => ws.length);
}

const memo = new Map();
// The drawing's slug for an exercise, or null when there's no confident match.
export function drawingFor(name, liftId) {
  const key = `${name}\u0000${liftId || ''}`;
  if (memo.has(key)) return memo.get(key);
  // A preset (presets.js) uses the drawing chosen for it, including stand-ins.
  let hit = PRESET_DRAWING.get(String(name).trim().toLowerCase()) || null;
  const rs = readings(name);
  if (hit) { memo.set(key, hit); return hit; }
  for (const ws of rs) { hit = BY_KEY.get(compact(ws)) || ALIAS_KEY.get(compact(ws)); if (hit) break; }
  if (!hit && liftId) hit = BY_LIFT[liftId] || null;
  if (!hit) for (const ws of rs) { hit = BY_SORTED.get(sorted(ws)); if (hit) break; }
  memo.set(key, hit);
  return hit;
}

export const drawingUrl = slug => `assets/drawings/${slug}.png`;

// Whether each drawing could be loaded: 'ok', 'failed', or 'loading' while being checked.
// A CSS mask that fails to load shows nothing and fires no event, so each drawing is checked once
// with an Image; failures show the barbell instead and are forgotten when the device is back online.
const status = new Map();
const barbell = size => `<span class="ex-art none" style="width:${size}px;height:${size}px" aria-hidden="true">${icon('barbell', Math.round(size * 0.55))}</span>`;

// The drawing (tinted to the text color) or a barbell icon, at a fixed size. Decorative:
// the exercise name always sits next to it.
export function exerciseArt(name, liftId, size = 64) {
  const slug = drawingFor(name, liftId);
  return slug && status.get(slug) !== 'failed'
    ? `<span class="ex-art" data-slug="${slug}" style="--img:url('${drawingUrl(slug)}');width:${size}px;height:${size}px" aria-hidden="true"></span>`
    : barbell(size);
}

// Swap a drawing that can't load for the barbell icon, at the same size.
const toBarbell = el => { el.outerHTML = barbell(parseInt(el.style.width, 10) || 64); };

// Call after drawing art into the page: checks each new drawing and swaps failures in place.
export function checkDrawings(root = document) {
  for (const el of root.querySelectorAll('.ex-art[data-slug]')) {
    const slug = el.dataset.slug, st = status.get(slug);
    if (st === 'failed') toBarbell(el);
    if (st) continue;
    status.set(slug, 'loading');
    const img = new Image();
    img.onload = () => status.set(slug, 'ok');
    img.onerror = () => {
      status.set(slug, 'failed');
      document.querySelectorAll(`.ex-art[data-slug="${slug}"]`).forEach(toBarbell);
    };
    img.src = drawingUrl(slug);
  }
}

// Back online: try failed drawings again on the next render.
window.addEventListener('online', () => { for (const [k, v] of status) if (v === 'failed') status.delete(k); });

// The same exercise however it's written: "DB Bench Presses" and "Dumbbell Bench Press" give the
// same key (shorthand expanded, plurals and punctuation dropped). Used to hide presets you
// already have and to filter the add-exercise search.
export const exerciseKey = name => compact(words(name));
