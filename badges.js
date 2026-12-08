// Rank emblems: carved, painted metal, drawn as SVG in a 64x64 box.
// badge(index, size) -> SVG string. Below 30px a simplified version is drawn so the chip stays readable.

// Each rank's colours (light -> dark) plus a readable text colour; used by the rank-up animation.
export const RANK_COLORS = [
  { light: '#a0703f', dark: '#5c3a1a', ink: '#ffffff' }, // Wood
  { light: '#f0b27a', dark: '#9a5b26', ink: '#ffffff' }, // Bronze
  { light: '#f7f9fb', dark: '#9aa3ad', ink: '#1D1D1F' }, // Silver
  { light: '#ffe98a', dark: '#d19a0c', ink: '#1D1D1F' }, // Gold
  { light: '#c9fbe6', dark: '#2fb886', ink: '#1D1D1F' }, // Platinum (mint)
  { light: '#bfe3ff', dark: '#1f63d6', ink: '#ffffff' }, // Diamond (blue)
  { light: '#e3c4ff', dark: '#7326c9', ink: '#ffffff' }, // Champion (purple)
  { light: '#ff8a7a', dark: '#a50f1c', ink: '#ffffff' }, // Titan (red)
  { light: '#ffffff', dark: '#c99a12', ink: '#1D1D1F' }, // Olympian (white with gold)
];

let n = 0;
const EDGE = '#16110d';

function kit(id) {
  const defs = [], made = new Set();
  const DIRS = { d: [0, 0, 1, 1], v: [0, 0, 0, 1], h: [0, 0, 1, 0] };
  const grad = (name, stops, dir = 'd') => {
    if (made.has(name)) return `url(#${id}${name})`;
    made.add(name);
    const [x1, y1, x2, y2] = DIRS[dir];
    defs.push(`<linearGradient id="${id}${name}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) =>
      `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`);
    return `url(#${id}${name})`;
  };
  defs.push(`<filter id="${id}sh" x="-40%" y="-40%" width="180%" height="180%">
    <feDropShadow dx=".8" dy="1.6" stdDeviation="1.1" flood-color="#000" flood-opacity=".6"/></filter>`);
  return { id, defs, grad, shadow: `filter="url(#${id}sh)"` };
}

// ---------- palettes (5+ tones, slightly muted) ----------

const P = {
  silver: {
    rim: [[0, '#e4e8ec'], [.18, '#b3bac2'], [.42, '#7b838c'], [.5, '#a0a8b1'], [.58, '#858d96'], [.8, '#535a63'], [1, '#2a2f35']],
    cl: [[0, '#c3c9d0'], [.45, '#9aa2ab'], [1, '#6e7680']],
    cr: [[0, '#8d949d'], [.45, '#6c737c'], [1, '#454b53']],
  },
  gold: {
    rim: [[0, '#f8e6a8'], [.18, '#dcb558'], [.42, '#a6772b'], [.5, '#c9993f'], [.58, '#ae7f30'], [.8, '#7a5017'], [1, '#432a07']],
    cl: [[0, '#e9c867'], [.45, '#c99b3d'], [1, '#956820']],
    cr: [[0, '#be903a'], [.45, '#9c6f28'], [1, '#684512']],
  },
  bladeL: [[0, '#f5f7f9'], [.3, '#d6dbe0'], [.6, '#b5bcc3'], [.85, '#d9dee3'], [1, '#a0a7af']],
  bladeR: [[0, '#adb4bc'], [.3, '#8f969e'], [.6, '#6f767e'], [.85, '#878e96'], [1, '#575d65']],
  wood: [[0, '#3b2413'], [.22, '#7d532e'], [.42, '#a9784a'], [.6, '#82562f'], [1, '#311d0e']],
  leather: [[0, '#21110a'], [.3, '#53301c'], [.48, '#76482a'], [.68, '#47291a'], [1, '#1a0d06']],
  goldBar: [[0, '#fbebb2'], [.28, '#ddb758'], [.52, '#a6772b'], [.68, '#c8983e'], [1, '#573a0c']],
  steelBar: [[0, '#f1f3f5'], [.28, '#bfc5cc'], [.52, '#7d848d'], [.68, '#a1a8b0'], [1, '#41474e']],
};

// ---------- shield: wide raised rim, recessed split centre ----------

const OUT = 'M32 5L53 11.5V30C53 44.5 44 53.5 32 59C20 53.5 11 44.5 11 30V11.5Z';
const IN = 'M32 12.5L45.6 16.6V30.5C45.6 41.2 39.8 48.2 32 52.2C24.2 48.2 18.4 41.2 18.4 30.5V16.6Z';
const RIM_MID = 'M32 8.8L49.3 14V30.2C49.3 42.8 41.9 50.8 32 55.6C22.1 50.8 14.7 42.8 14.7 30.2V14Z';

function shield(k, pal) {
  const rim = k.grad('rim', pal.rim, 'd');
  const L = k.grad('cl', pal.cl, 'v'), R = k.grad('cr', pal.cr, 'v');
  const lip = k.grad('lip', [[0, '#000', .7], [.45, '#000', .2], [.7, '#fff', .15], [1, '#fff', .55]], 'd');
  const cast = k.grad('cast', [[0, '#000', .55], [.2, '#000', .12], [.35, '#000', 0]], 'd');
  const sheen = k.grad('rs', [[0, '#fff', .5], [.35, '#fff', 0], [.65, '#000', 0], [1, '#000', .35]], 'd');
  k.defs.push(`<clipPath id="${k.id}in"><path d="${IN}"/></clipPath>`);
  // Inner chamfer: the rim's inner face slopes down into the recess, so it's lit the opposite way.
  const chamfer = k.grad('ch', pal.rim.map(([o, c]) => [Math.round((1 - o) * 100) / 100, c]).reverse(), 'd');
  return `<g ${k.shadow}><path d="${OUT}" fill="${rim}" stroke="${EDGE}" stroke-width="1.1" stroke-linejoin="round"/></g>
    <path d="${RIM_MID}" fill="${chamfer}"/>
    <path d="${RIM_MID}" fill="#000" fill-opacity=".14"/>
    <path d="${RIM_MID}" fill="none" stroke="${sheen}" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M12.3 29.5V12.5L31.5 6.6" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width=".8" stroke-linecap="round"/>
    <path d="M51.7 31C51.5 44 43.5 52.5 32.5 57.8" fill="none" stroke="#000" stroke-opacity=".35" stroke-width=".8" stroke-linecap="round"/>
    <path d="M13.5 12.8L19 11.1M13 15V20" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/>
    <g clip-path="url(#${k.id}in)">
      <rect x="0" y="0" width="32" height="64" fill="${L}"/><rect x="32" y="0" width="32" height="64" fill="${R}"/>
      <path d="${IN}" fill="${cast}"/>
      <path d="M31.7 10V56" stroke="#fff" stroke-opacity=".45" stroke-width=".5"/>
      <path d="M32.3 10V56" stroke="#000" stroke-opacity=".3" stroke-width=".5"/>
    </g>
    <path d="${IN}" fill="none" stroke="${lip}" stroke-width="1.8" stroke-linejoin="round"/>`;
}

// Seven-stop rim palette plus left/right centre halves from a list of tones (light → dark).
const pal = (r, l, c) => ({
  rim: [[0, r[0]], [.18, r[1]], [.42, r[2]], [.5, r[3]], [.58, r[4]], [.8, r[5]], [1, r[6]]],
  cl: [[0, l[0]], [.45, l[1]], [1, l[2]]],
  cr: [[0, c[0]], [.45, c[1]], [1, c[2]]],
});
const PAL = {
  iron: pal(['#b9bec4', '#8a9097', '#5a6067', '#767c84', '#5f656c', '#393e44', '#1c1f23'], ['#9ea4ab', '#767c84', '#4d5258'], ['#6d737a', '#53585f', '#33373c']),
  bronze: pal(['#f1c89b', '#c98f58', '#8e5a2c', '#ad7442', '#935f30', '#5f3816', '#331c08'], ['#d9a06a', '#b07843', '#7d4c22'], ['#a86f3d', '#875529', '#573212']),
  plat: pal(['#e2f5ec', '#a9d9c3', '#5d9c83', '#82bba3', '#66a38a', '#3b6e5a', '#1d3d31'], ['#bfe6d4', '#8cc4ab', '#5a947b'], ['#7fb59d', '#5f957d', '#3b6a56']),
  purple: pal(['#e2cdf5', '#b48ce0', '#6f3fa6', '#8d5dc4', '#7446aa', '#45226e', '#22103a'], ['#a477d4', '#7f4fb5', '#56307f'], ['#784aac', '#5c378a', '#3a1f5c']),
  dark: pal(['#c2c7cd', '#8b9198', '#50565d', '#6c727a', '#555b62', '#30343a', '#16181c'], ['#d9655a', '#b03a31', '#74161a'], ['#a3332c', '#7f2120', '#4c0c0f']),
  steelRed: pal(['#e9ecef', '#b5bcc3', '#727a83', '#949ca5', '#7a828b', '#474d55', '#23272c'], ['#d9655a', '#b03a31', '#74161a'], ['#a3332c', '#7f2120', '#4c0c0f']),
  white: pal(['#fffaf0', '#f1dfa8', '#c49a3c', '#e2c070', '#c9a14a', '#8a6418', '#4c3408'], ['#fbf6ea', '#e9dfc8', '#c3b48f'], ['#e2d7bd', '#c9bb98', '#9a8a63']),
};

// Generic raised plate: wide rim lit top-left, chamfered inner face, recessed centre split in two.
// mid/inn default to the outline scaled about (cx, cy).
function plate(k, p, out, o = {}) {
  const { name = 'p', cx = 32, cy = 32, mid, inn, k1 = 0.86, k2 = 0.72, split = cx, center = '' } = o;
  const T = s => `transform="translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})"`;
  const midA = mid ? `d="${mid}"` : `d="${out}" ${T(k1)}`;
  const innA = inn ? `d="${inn}"` : `d="${out}" ${T(k2)}`;
  const sw = inn ? 1.8 : 1.8 / k2;
  const rim = k.grad(name + 'rim', p.rim, 'd');
  const ch = k.grad(name + 'ch', p.rim.map(([o2, c]) => [Math.round((1 - o2) * 100) / 100, c]).reverse(), 'd');
  const L = k.grad(name + 'L', p.cl, 'v'), R = k.grad(name + 'R', p.cr, 'v');
  const lip = k.grad('lip', [[0, '#000', .7], [.45, '#000', .2], [.7, '#fff', .15], [1, '#fff', .55]], 'd');
  const cast = k.grad('cast', [[0, '#000', .55], [.2, '#000', .12], [.35, '#000', 0]], 'd');
  const spec = k.grad('spec', [[0, '#fff', .95], [.3, '#fff', 0], [.7, '#000', 0], [1, '#000', .45]], 'd');
  k.defs.push(`<clipPath id="${k.id}${name}clip"><path ${innA}/></clipPath>`);
  return `<g ${k.shadow}><path d="${out}" fill="${rim}" stroke="${EDGE}" stroke-width="1" stroke-linejoin="round"/></g>
    <path d="${out}" fill="none" stroke="${spec}" stroke-width=".9" stroke-linejoin="round" ${T(0.965)}/>
    <path ${midA} fill="${ch}"/><path ${midA} fill="#000" fill-opacity=".14"/>
    <g clip-path="url(#${k.id}${name}clip)">
      <rect x="-20" y="-20" width="${split + 20}" height="104" fill="${L}"/><rect x="${split}" y="-20" width="${84 - split}" height="104" fill="${R}"/>
      ${center}
      <path ${innA} fill="${cast}"/>
      <path d="M${split - 0.3} -20V84" stroke="#fff" stroke-opacity=".4" stroke-width=".5"/>
      <path d="M${split + 0.3} -20V84" stroke="#000" stroke-opacity=".3" stroke-width=".5"/>
    </g>
    <path ${innA} fill="none" stroke="${lip}" stroke-width="${sw}" stroke-linejoin="round"/>`;
}

// A domed rivet with a glint.
const rivet = (k, x, y, r = 1.5) => `<circle cx="${x}" cy="${y + 0.5}" r="${r}" fill="#000" fill-opacity=".45"/>
  <circle cx="${x}" cy="${y}" r="${r}" fill="${k.grad('rv', P.steelBar, 'd')}" stroke="${EDGE}" stroke-width=".5"/>
  <circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.32}" fill="#fff"/>`;

// Carved groove: a dark cut with a lit lower lip.
const groove = (d, w = .7) => `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="${w}" stroke-linecap="round"/>
  <path d="${d}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="${w * 0.7}" stroke-linecap="round" transform="translate(.4 .6)"/>`;

const sparkle = (x, y, s) => `<path d="M${x} ${y - s}L${x + s * .22} ${y - s * .22}L${x + s} ${y}L${x + s * .22} ${y + s * .22}L${x} ${y + s}L${x - s * .22} ${y + s * .22}L${x - s} ${y}L${x - s * .22} ${y - s * .22}Z" fill="#fff"/>`;
const mirror = s => `${s}<g transform="matrix(-1 0 0 1 64 0)">${s}</g>`;

// ---------- weapons (drawn pointing up from the origin) ----------

function axe(k, t) {
  const wood = k.grad('axW', P.wood, 'h'), band = k.grad('axB', P.steelBar, 'v');
  const hi = k.grad('axH', [[0, '#f2f4f6'], [.35, '#c9ced4'], [.7, '#9aa1a9'], [1, '#7c838b']], 'd');
  const lo = k.grad('axL', [[0, '#8c939b'], [.35, '#6c737b'], [.7, '#4e545b'], [1, '#33383e']], 'd');
  const HEAD = 'M2 -29L8 -29C12 -35 18 -37.5 23 -36.5C19.5 -28 19.5 -13 23 -5C18 -4 12 -6.5 8 -12.5L2 -12.5Z';
  k.defs.push(`<clipPath id="${k.id}axclip"><path d="${HEAD}"/></clipPath>`);
  return `<g transform="${t}"><g ${k.shadow}>
    <path d="M-2.6 -27H2.6V30H-2.6Z" fill="${wood}" stroke="${EDGE}" stroke-width=".7"/>
    <path d="M-3 28H3V31.5L0 34L-3 31.5Z" fill="${band}" stroke="${EDGE}" stroke-width=".7"/>
    <path d="M-2.2 -24L-11 -21L-2.2 -17Z" fill="${lo}" stroke="${EDGE}" stroke-width=".7" stroke-linejoin="round"/>
    <path d="${HEAD}" fill="${lo}" stroke="${EDGE}" stroke-width=".7" stroke-linejoin="round"/>
    <path d="M-3.4 -31H3.4V-11H-3.4Z" fill="${band}" stroke="${EDGE}" stroke-width=".7"/></g>
    <g clip-path="url(#${k.id}axclip)"><path d="M0 -40H30V-21L0 -20Z" fill="${hi}"/></g>
    <path d="M22 -35.5C18.8 -27.5 18.8 -13.5 22 -6" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width=".9" transform="translate(-1.4 0)"/>
    <path d="M-2.2 -21.2L-10 -21" stroke="#fff" stroke-opacity=".6" stroke-width=".5"/>
    ${rivet(k, 0, -26, 1.2)}${rivet(k, 0, -15.5, 1.2)}
    <path d="M-1.2 -10V27" stroke="#e8c08a" stroke-opacity=".7" stroke-width=".7"/><path d="M1.8 -10V27" stroke="#000" stroke-opacity=".35" stroke-width=".6"/></g>`;
}

function spear(k, t) {
  const L = k.grad('spL', P.bladeL, 'v'), R = k.grad('spR', P.bladeR, 'v');
  const wood = k.grad('spW', P.wood, 'h'), band = k.grad('spB', P.steelBar, 'v');
  const HEAD = 'M0 -39C3.6 -34 6.3 -28.5 5.6 -24L0 -19.5L-5.6 -24C-6.3 -28.5 -3.6 -34 0 -39Z';
  return `<g transform="${t}"><g ${k.shadow}>
    <path d="M-2.4 -18H2.4V29H-2.4Z" fill="${wood}" stroke="${EDGE}" stroke-width=".7"/>
    <path d="M-2.5 26.5H2.5V31.5L0 33.5L-2.5 31.5Z" fill="${band}" stroke="${EDGE}" stroke-width=".7"/>
    <path d="M-2.8 -21H2.8V-16H-2.8Z" fill="${band}" stroke="${EDGE}" stroke-width=".7"/>
    <path d="M0 -39C-3.6 -34 -6.3 -28.5 -5.6 -24L0 -19.5Z" fill="${L}"/>
    <path d="M0 -39C3.6 -34 6.3 -28.5 5.6 -24L0 -19.5Z" fill="${R}"/>
    <path d="${HEAD}" fill="none" stroke="${EDGE}" stroke-width=".7" stroke-linejoin="round"/></g>
    <path d="M0 -37.5V-21" stroke="#fff" stroke-opacity=".85" stroke-width=".45"/>
    <path d="M-1 -17V27" stroke="#e8c08a" stroke-opacity=".75" stroke-width=".7"/><path d="M1.6 -17V27" stroke="#000" stroke-opacity=".35" stroke-width=".6"/></g>`;
}

function sword(k, t) {
  const L = k.grad('swL', P.bladeL, 'v'), R = k.grad('swR', P.bladeR, 'v');
  const gold = k.grad('swG', P.goldBar, 'v'), grip = k.grad('swH', P.leather, 'h');
  const BLADE = 'M0 -38L4.8 -31V5H-4.8V-31Z';
  const GUARD = 'M-12.5 4.6C-9 6.6 -4 6 0 6C4 6 9 6.6 12.5 4.6L13 9.2C9 10.4 4 9.8 0 9.8C-4 9.8 -9 10.4 -13 9.2Z';
  return `<g transform="${t}"><g ${k.shadow}>
    <path d="M0 -38L-4.8 -31V5H0Z" fill="${L}"/><path d="M0 -38L4.8 -31V5H0Z" fill="${R}"/>
    <path d="${BLADE}" fill="none" stroke="${EDGE}" stroke-width=".7" stroke-linejoin="round"/>
    <path d="M-2.2 9.5H2.2V19.5H-2.2Z" fill="${grip}" stroke="${EDGE}" stroke-width=".7"/>
    <path d="${GUARD}" fill="${gold}" stroke="${EDGE}" stroke-width=".7" stroke-linejoin="round"/>
    <circle cx="0" cy="22.6" r="3.3" fill="${gold}" stroke="${EDGE}" stroke-width=".7"/></g>
    <path d="M-.3 -36.5V4.5" stroke="#fff" stroke-opacity=".9" stroke-width=".5"/><path d="M-4.1 -30.5V4.5" stroke="#fff" stroke-opacity=".45" stroke-width=".4"/>
    <path d="M-2.2 12L2.2 10.6M-2.2 15L2.2 13.6M-2.2 18L2.2 16.6" stroke="#0d0704" stroke-opacity=".7" stroke-width=".6"/>
    <path d="M-11.5 5.6C-7 7.2 7 7.2 11.5 5.6" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width=".5"/>
    <circle cx="-1" cy="21.5" r="1" fill="#fff" fill-opacity=".8"/></g>`;
}

function crown(k) {
  const gold = k.grad('crG', P.goldBar, 'v'), dark = k.grad('crD', [[0, '#c49237'], [.5, '#8e6120'], [1, '#4e3209']], 'v');
  const CROWN = 'M23.5 13.5L24.3 4.2L28.4 8.4L32 2L35.6 8.4L39.7 4.2L40.5 13.5Z';
  k.defs.push(`<clipPath id="${k.id}crownclip"><path d="${CROWN}"/></clipPath>`);
  return `<g ${k.shadow}><path d="${CROWN}" fill="${gold}" stroke="${EDGE}" stroke-width=".8" stroke-linejoin="round"/></g>
    <g clip-path="url(#${k.id}crownclip)"><rect x="32" y="0" width="12" height="16" fill="${dark}" fill-opacity=".7"/>
      <rect x="20" y="10.3" width="24" height="4" fill="#000" fill-opacity=".25"/></g>
    <path d="M24.6 5.3L28.4 9.3L32 3.2" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width=".5"/>
    <path d="M23.8 10.4H40.2" stroke="#fff" stroke-opacity=".5" stroke-width=".5"/>
    <circle cx="32" cy="10.9" r="1.6" fill="#b0283a" stroke="${EDGE}" stroke-width=".5"/><circle cx="31.5" cy="10.4" r=".5" fill="#fff"/>
    <circle cx="27" cy="11.6" r="1" fill="#2f6fb8" stroke="${EDGE}" stroke-width=".4"/>
    <circle cx="37" cy="11.6" r="1" fill="#2f6fb8" stroke="${EDGE}" stroke-width=".4"/>`;
}

// Mirror an absolute SVG path (M L H V C A Z) across x = 32, so mirrored parts keep top-left lighting.
function flipX(d) {
  let cmd = '', i = 0;
  return d.match(/[A-Za-z]|-?\d*\.?\d+/g).map(t => {
    if (/[A-Za-z]/.test(t)) { cmd = t; i = 0; return t; }
    const v = +t, j = i++;
    if (cmd === 'H') return 64 - v;
    if (cmd === 'V') return v;
    if (cmd === 'A') { const a = j % 7; return a === 5 ? 64 - v : a === 4 ? 1 - v : v; }
    return j % 2 === 0 ? 64 - v : v;
  }).join(' ');
}
const both = (d, draw) => draw(d, 'l') + draw(flipX(d), 'r');

const SH = { mid: RIM_MID, inn: IN };

// Metal wing built from layered feather rows (back row darker), each with carved seams.
function wing(k, rows, seams, side) {
  const back = k.grad('wgB', [[0, '#d5dadf'], [.3, '#a4abb3'], [.6, '#737a83'], [.85, '#59606a'], [1, '#383d44']], 'd');
  const front = k.grad('wgF', [[0, '#f4f6f8'], [.3, '#cdd2d8'], [.6, '#9ea5ad'], [.85, '#848b94'], [1, '#5c636b']], 'd');
  const f = side === 'r' ? flipX : d => d;
  return rows.map((r, i) => `<g ${k.shadow}><path d="${f(r)}" fill="${i === rows.length - 1 ? front : back}" stroke="${EDGE}" stroke-width=".8" stroke-linejoin="round"/></g>`).join('')
    + seams.map(s => groove(f(s), .6)).join('');
}
const goldWing = k => k.grad('wgF', [[0, '#fffaf0'], [.25, '#f1dfa8'], [.55, '#d0a94e'], [.8, '#a98030'], [1, '#6e4f14']], 'd');

function leaf(k, x, y, rot, s = 1) {
  const hi = k.grad('lfH', [[0, '#fbe9ad'], [.5, '#d6ad4c'], [1, '#9c6f20']], 'v');
  const lo = k.grad('lfL', [[0, '#c1913a'], [.5, '#946522'], [1, '#5e3d0e']], 'v');
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(0)}) scale(${s})">
    <path d="M0 -5.5C-2.9 -2.2 -2.9 2.2 0 5.5Z" fill="${hi}"/><path d="M0 -5.5C2.9 -2.2 2.9 2.2 0 5.5Z" fill="${lo}"/>
    <path d="M0 -5.5C-2.9 -2.2 -2.9 2.2 0 5.5C2.9 2.2 2.9 -2.2 0 -5.5Z" fill="none" stroke="${EDGE}" stroke-width=".5"/></g>`;
}

// ---------- full-size emblems ----------

const PLANKS = k => {
  const bd = k.grad('bd', [[0, '#a6744a'], [.25, '#8a5c34'], [.55, '#724826'], [.8, '#835632'], [1, '#4a2c14']], 'v');
  const band = k.grad('ib', [[0, '#a9afb6'], [.3, '#7c838a'], [.55, '#555b62'], [.75, '#6a7078'], [1, '#2b2f34']], 'v');
  return `<rect x="10" y="0" width="44" height="64" fill="${bd}"/>
    <rect x="32" y="0" width="22" height="64" fill="#000" fill-opacity=".22"/>
    ${[25, 32, 39].map(x => groove(`M${x} 8V60`, 1)).join('')}
    <g fill="none" stroke="#2b170a" stroke-opacity=".45" stroke-width=".5">
      <path d="M21 14C22 22 20 30 22 44"/><path d="M28 16C29 26 27.5 34 29 50"/><path d="M35 15C36 24 34.5 34 36 48"/><path d="M42 18C43 26 41.5 32 43 42"/>
      <path d="M22.5 34C21.5 36 21.5 38 22.5 40"/><path d="M36.5 22C35.5 24 35.5 26 36.5 28"/></g>
    <g ${k.shadow}><path d="M10 25.5H54V31H10Z" fill="${band}"/><path d="M10 40.5H54V45.5H10Z" fill="${band}"/></g>
    <path d="M10 25.9H54M10 40.9H54" stroke="#fff" stroke-opacity=".55" stroke-width=".5"/>
    ${[21, 28.5, 35.5, 43].map(x => rivet(k, x, 28.3, 1.3)).join('')}${[24, 32, 40].map(x => rivet(k, x, 43, 1.2)).join('')}`;
};

const GEM_PTS = { A: [9, 22], B: [19, 7], M: [32, 7], C: [45, 7], D: [55, 22], P: [25.5, 15], Q: [38.5, 15],
  g1: [20, 22], g2: [32, 22], g3: [44, 22], E: [32, 61] };
const GEM_FACETS = [
  ['ABP', '#bcdcff'], ['BMP', '#eaf5ff'], ['PMQ', '#d4e9ff'], ['MCQ', '#8cc0f5'], ['CDQ', '#5f9fe0'],
  ['A P g1', '#8cc0f5'], ['P g2 g1', '#c4e0ff'], ['P Q g2', '#a6cffa'], ['Q g3 g2', '#5f9fe0'], ['Q D g3', '#3d7cc4'],
  ['A g1 E', '#4f8fd6'], ['g1 g2 E', '#6aa6e6'], ['g2 g3 E', '#2a5ea3'], ['g3 D E', '#173d74'],
];
const facetPts = key => (key.includes(' ') ? key.split(' ') : key.split('')).map(p => GEM_PTS[p].join(',')).join(' ');

// Claw drawn with its tip at the origin, gripping toward +x from outside.
const CLAW = 'M-11 -5C-7 -8.5 -1 -7 3.5 -2.2C4.6 -.8 4 1.4 2.4 1.6C.4 -.6 -2.6 -1.2 -5.5 .6L-8.5 4.5C-11.5 2.5 -12.5 -2 -11 -5Z';
const claw = (k, x, y, rot) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(.62)"><g ${k.shadow}>
  <path d="${CLAW}" fill="${k.grad('clw', [[0, '#e6e9ec'], [.25, '#a9b0b8'], [.5, '#6b727b'], [.7, '#888f98'], [1, '#2f3439']], 'v')}" stroke="${EDGE}" stroke-width=".7" stroke-linejoin="round"/></g>
  <path d="M-10 -4.6C-6.5 -7.4 -1.5 -6.2 2.6 -2.2" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width=".55"/></g>`;


const FLAME = 'M32 0C36 6 41 5 42 11C45 7 49 9 49 14C53 12 56 18 53 24C57 27 55 35 50 38H14C9 35 7 27 11 24C8 18 11 12 15 14C15 9 19 7 22 11C23 5 28 6 32 0Z';
const SIDE = 'M2 31C2 22 9 17 18 18L22 53C14 57 5 52 2 43Z';
const HEADP = 'M15 17H49L52 20V33L49 36H15L12 33V20Z';

const MEDAL = 'M32 16A18 18 0 1 1 32 52A18 18 0 1 1 32 16Z';
const BOLT = 'M36.5 19L24.5 36H31L27 50.5L40.5 31H34L39 19Z';

const FULL = {
  0: k => `${plate(k, PAL.iron, OUT, { ...SH, name: 's', center: PLANKS(k) })}
    ${[[14.5, 14], [32, 8.8], [49.5, 14], [12.8, 29], [51.2, 29], [19, 46], [45, 46], [32, 55.4]].map(([x, y]) => rivet(k, x, y, 1.6)).join('')}`,

  1: k => `${plate(k, PAL.bronze, OUT, { ...SH, name: 's' })}
    <g ${k.shadow}><circle cx="32" cy="33" r="6.5" fill="${k.grad('boss', [[0, '#fbdcb6'], [.3, '#d99c62'], [.6, '#9c6433'], [.8, '#b57b45'], [1, '#4e2a0e']], 'd')}" stroke="${EDGE}" stroke-width=".7"/></g>
    <circle cx="32" cy="33" r="4" fill="none" stroke="#000" stroke-opacity=".3" stroke-width=".7"/><circle cx="29.7" cy="30.7" r="1.3" fill="#fff" fill-opacity=".85"/>
    ${axe(k, 'translate(31 35) rotate(32)')}`,

  4: k => `${['l', 'r'].map(s => wing(k,
      ['M17 17C10 12 4 12 0 15C2 17 2 19 1 21C4 21 5 23 4 25C7 25 8 27 7 30C10 29 12 31 12 34L18 29Z',
       'M17 21C12 18 8 18 5 20C6 22 6 23 5 25C8 25 9 27 8 29C11 29 12 31 12 33L18 29Z'],
      ['M15 18.5C10 16 6 16 2 17.5', 'M16 25C13 23.5 10 23.5 6.5 24'], s)).join('')}
    ${plate(k, PAL.plat, OUT, { ...SH, name: 's' })}
    ${sword(k, 'translate(32 34) rotate(-42)')}${sword(k, 'translate(32 34) rotate(42)')}
    ${crown(k)}`,

  5: k => `<g ${k.shadow}><polygon points="${facetPts('A B C D E')}" transform="translate(32 30) scale(1.13) translate(-32 -30)"
      fill="${k.grad('set', [[0, '#c2c7cd'], [.2, '#8b9198'], [.45, '#50565d'], [.55, '#6c727a'], [.8, '#30343a'], [1, '#16181c']], 'd')}" stroke="${EDGE}" stroke-width=".9" stroke-linejoin="round"/></g>
    <polygon points="${facetPts('A B C D E')}" transform="translate(32 30) scale(1.13) translate(-32 -30)" fill="none"
      stroke="${k.grad('spec', [[0, '#fff', .95], [.3, '#fff', 0], [.7, '#000', 0], [1, '#000', .45]], 'd')}" stroke-width=".8"/>
    ${GEM_FACETS.map(([key, c]) => `<polygon points="${facetPts(key)}" fill="${c}"/>`).join('')}
    <g fill="none" stroke="#fff" stroke-opacity=".45" stroke-width=".45" stroke-linejoin="round">
      ${GEM_FACETS.map(([key]) => `<polygon points="${facetPts(key)}"/>`).join('')}</g>
    <polygon points="${facetPts('A B C D E')}" fill="none" stroke="${EDGE}" stroke-width="1" stroke-linejoin="round"/>
    <path d="M19.5 8.2L31.5 8.2" stroke="#fff" stroke-width=".8" stroke-linecap="round"/>
    <path d="M10.5 21.4L19.3 8.6" stroke="#fff" stroke-opacity=".8" stroke-width=".6"/>
    <polygon points="${facetPts('BMP')}" fill="#fff" fill-opacity=".35"/>
    ${claw(k, 9.5, 22, 0)}${`<g transform="matrix(-1 0 0 1 64 0)">${claw(k, 9.5, 22, 0)}</g>`}
    ${claw(k, 32, 60, -90)}${claw(k, 19.5, 7.5, 60)}${`<g transform="matrix(-1 0 0 1 64 0)">${claw(k, 19.5, 7.5, 60)}</g>`}
    ${sparkle(50, 6, 3)}${sparkle(13, 40, 2.2)}${sparkle(27, 13, 1.6)}`,

  6: k => {
    const steelL = k.grad('hL', [[0, '#eef1f4'], [.3, '#c3c9d0'], [.6, '#939aa3'], [.85, '#a8afb7'], [1, '#5c636b']], 'v');
    const steelR = k.grad('hR', [[0, '#a2a9b1'], [.3, '#7f868e'], [.6, '#5d646c'], [.85, '#6d747c'], [1, '#30353b']], 'v');
    const gold = k.grad('swG', P.goldBar, 'v');
    const plume = k.grad('pl', [[0, '#f3e6ff'], [.25, '#c79af0'], [.5, '#8d4fd0'], [.75, '#6a32a8'], [1, '#341454']], 'd');
    const HELM = 'M21 23C21 19.5 26 17.5 32 17.5C38 17.5 43 19.5 43 23V46.5C43 49.5 38 52 32 52.5C26 52 21 49.5 21 46.5Z';
    const PLUME = 'M31 17C27.5 11 28 4 33 -1C32.5 4 35 6 39 3.5C37.5 7.5 40 9 44.5 7.5C42.5 11.5 45 12.5 49 12C45 16 40 18 34 18Z';
    const CORONET = 'M22.5 21.5L23.3 15.2L26.4 17.8L29.2 13.8L32 16.6L34.8 13.8L37.6 17.8L40.7 15.2L41.5 21.5Z';
    const SLIT = 'M22.6 30.6H30.3V33.6H22.6Z';
    k.defs.push(`<clipPath id="${k.id}helm"><path d="${HELM}"/></clipPath>`);
    const holes = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      holes.push([24.2 + c * 1.9 + (r % 2) * 0.9, 38.5 + r * 2]);
      holes.push([64 - (24.2 + c * 1.9 + (r % 2) * 0.9), 38.5 + r * 2]);
    }
    return `${plate(k, PAL.purple, OUT, { ...SH, name: 's' })}
      <path d="${RIM_MID}" fill="none" stroke="${gold}" stroke-width="1.1" stroke-linejoin="round"/>
      ${[[14.5, 14], [49.5, 14], [32, 56]].map(([x, y]) => rivet(k, x, y, 1.4)).join('')}
      ${sword(k, 'translate(32 37) rotate(-40)')}${sword(k, 'translate(32 37) rotate(40)')}
      <g ${k.shadow}><path d="${PLUME}" fill="${plume}" stroke="${EDGE}" stroke-width=".7" stroke-linejoin="round"/></g>
      ${['M31.5 15.5C30 10.5 30.5 5.5 32.6 1.5', 'M33.5 15.5C34 11 36 7.5 38.5 4.5', 'M35 16.5C37 13 40 10.5 44 8.3', 'M36.5 17.3C39.5 15.5 43 14 47.5 12.6'].map(g => groove(g, .5)).join('')}
      <g ${k.shadow}><path d="${HELM}" fill="${steelR}" stroke="${EDGE}" stroke-width=".9" stroke-linejoin="round"/></g>
      <g clip-path="url(#${k.id}helm)"><rect x="0" y="0" width="32" height="64" fill="${steelL}"/>
        <path d="M21 41C26 44 38 44 43 41V60H21Z" fill="#000" fill-opacity=".2"/>
        <path d="M21 21C26 19 38 19 43 21V24C38 22 26 22 21 24Z" fill="#fff" fill-opacity=".25"/></g>
      <path d="M22.3 46V23.2C22.3 20.6 26 18.9 31.5 18.8" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width=".6"/>
      <path d="M41.8 24V46.3C41.8 48.6 38 50.6 32.5 51.2" fill="none" stroke="#000" stroke-opacity=".35" stroke-width=".6"/>
      <g ${k.shadow}>
        <path d="M21 27.6H43V30.4H21Z" fill="${gold}" stroke="${EDGE}" stroke-width=".6"/>
        <path d="M30.6 18H33.4V52.3H30.6Z" fill="${gold}" stroke="${EDGE}" stroke-width=".6"/>
        <path d="M21 45C26 47.3 38 47.3 43 45V47.6C38 50 26 50 21 47.6Z" fill="${gold}" stroke="${EDGE}" stroke-width=".6"/>
      </g>
      <path d="M21.4 28H42.6M31.3 18.5V51.8" stroke="#fff" stroke-opacity=".7" stroke-width=".45"/>
      <path d="${SLIT}" fill="#0b0710"/><path d="${flipX(SLIT)}" fill="#0b0710"/>
      <path d="M22.6 33.6H30.3M33.7 33.6H41.4" stroke="#fff" stroke-opacity=".45" stroke-width=".45"/>
      <path d="M23.8 32.1H28.6M35.4 32.1H40.2" stroke="#9c5ee8" stroke-opacity=".9" stroke-width=".9" stroke-linecap="round"/>
      ${holes.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y}" r=".6" fill="#0b0710"/>`).join('')}
      ${[[23, 29], [41, 29], [32, 24.5], [32, 41]].map(([x, y]) => rivet(k, x, y, .85)).join('')}
      <g ${k.shadow}><path d="${CORONET}" fill="${gold}" stroke="${EDGE}" stroke-width=".7" stroke-linejoin="round"/></g>
      <path d="M23.6 16.3L26.4 18.6L29.2 14.8" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width=".45"/>
      <path d="M22.7 19.6H41.3" stroke="#000" stroke-opacity=".3" stroke-width=".8"/>
      <circle cx="32" cy="19.4" r="1.3" fill="#9c5ee8" stroke="${EDGE}" stroke-width=".4"/><circle cx="31.6" cy="19" r=".4" fill="#fff"/>
      <circle cx="26.5" cy="19.6" r=".85" fill="#b0283a" stroke="${EDGE}" stroke-width=".35"/>
      <circle cx="37.5" cy="19.6" r=".85" fill="#b0283a" stroke="${EDGE}" stroke-width=".35"/>`;
  },

  7: k => {
    const fire = k.grad('fo', [[0, '#ffd27a'], [.25, '#f59a32'], [.55, '#d1521d'], [.8, '#962412'], [1, '#4a0c06']], 'v');
    const fire2 = k.grad('fm', [[0, '#fff0b0'], [.4, '#ffb347'], [.8, '#e8702a'], [1, '#b8401a']], 'v');
    const fire3 = k.grad('fi', [[0, '#ffffff'], [.35, '#fff6c8'], [1, '#ffc65c']], 'v');
    const red = k.grad('lm', [[0, '#e9867a'], [.25, '#c4473b'], [.5, '#97271f'], [.7, '#ad362c'], [1, '#4a0a0d']], 'v');
    const gold = k.grad('swG', P.goldBar, 'v'), grip = k.grad('swH', P.leather, 'h'), steel = k.grad('axB', P.steelBar, 'v');
    const capG = k.grad('cap', [[0, '#eef1f4'], [.3, '#b9c0c7'], [.6, '#7d848d'], [.8, '#959ca5'], [1, '#3d434a']], 'd');
    const FIRE = 'M32 -1C35 4 39 4 40.5 9C42 5.5 46 5 47 9.5C50 8 54 11 53 16C57 17 59 22 56 27C59 30 58 35 54 37L50 44H14L10 37C6 35 5 30 8 27C5 22 7 17 11 16C10 11 14 8 17 9.5C18 5 22 5.5 23.5 9C25 4 29 4 32 -1Z';
    const T = s => `transform="translate(32 30) scale(${s}) translate(-32 -30)"`;
    const LAMES = ['M2.5 37C5.5 33 11 32 16 32.5L17 41.5C12.5 41 7.5 42 4 45Z',
      'M1.5 27.5C4.5 23.5 10 22.5 15.5 23L16.5 32C12 31.5 6.5 32.5 2.5 35.5Z',
      'M2.5 18C5.5 14 10.5 13 15 13.5L16 22.5C11.5 22 6.5 23 3 26Z'];
    const lameSide = s => LAMES.map(d => {
      const p = s === 'l' ? d : flipX(d);
      return `<g ${k.shadow}><path d="${p}" fill="${red}" stroke="${EDGE}" stroke-width=".8" stroke-linejoin="round"/></g>
        <path d="${p}" fill="none" stroke="${k.grad('spec', [[0, '#fff', .95], [.3, '#fff', 0], [.7, '#000', 0], [1, '#000', .45]], 'd')}" stroke-width=".7"/>`;
    }).join('');
    const HEAD = 'M18.5 18.5L21.5 16.5H42.5L45.5 18.5L47 26L45.5 33.5L42.5 35.5H21.5L18.5 33.5L17 26Z';
    return `<path d="${FIRE}" fill="${fire}" stroke="${EDGE}" stroke-width=".9" stroke-linejoin="round"/>
      <path d="${FIRE}" fill="${fire2}" ${T(0.78)}/><path d="${FIRE}" fill="${fire3}" fill-opacity=".92" ${T(0.5)}/>
      ${lameSide('l')}${lameSide('r')}
      ${[[5.5, 19.5], [4.8, 29], [5.8, 38.5]].map(([x, y]) => rivet(k, x, y, 1.15) + rivet(k, 64 - x, y, 1.15)).join('')}
      <g ${k.shadow}><path d="M29 35H35V56H29Z" fill="${grip}" stroke="${EDGE}" stroke-width=".7"/>
        <path d="M28 55H36V58L32 64L28 58Z" fill="${steel}" stroke="${EDGE}" stroke-width=".7" stroke-linejoin="round"/>
        <path d="M27.5 35H36.5V39H27.5Z" fill="${gold}" stroke="${EDGE}" stroke-width=".6"/></g>
      ${[41, 45, 49, 53].map(y => `<path d="M29 ${y + 1.8}L35 ${y}" stroke="#0d0704" stroke-opacity=".75" stroke-width=".7"/><path d="M29 ${y + 2.4}L35 ${y + 0.6}" stroke="#a8754e" stroke-opacity=".5" stroke-width=".4"/>`).join('')}
      <g ${k.shadow}><path d="M28.6 17L32 5L35.4 17Z" fill="${steel}" stroke="${EDGE}" stroke-width=".7" stroke-linejoin="round"/></g>
      <path d="M32 5L35.4 17H32Z" fill="#000" fill-opacity=".3"/><path d="M31.5 7L29.4 16" stroke="#fff" stroke-opacity=".8" stroke-width=".45"/>
      ${plate(k, PAL.steelRed, HEAD, { name: 'hh', cx: 32, cy: 26, k1: .91, k2: .76 })}
      ${[[12, 'M12 18.5H17.5V33.5H12Z'], [46.5, 'M46.5 18.5H52V33.5H46.5Z']].map(([x, d]) => `<g ${k.shadow}><path d="${d}" fill="${capG}" stroke="${EDGE}" stroke-width=".8"/></g>
        <path d="M${x + .8} 32.6V19.3H${x + 4.7}" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width=".5"/>
        ${groove(`M${x + 1} 22.5H${x + 4.5}M${x + 1} 26H${x + 4.5}M${x + 1} 29.5H${x + 4.5}`, .55)}`).join('')}
      <g ${k.shadow}><path d="M28.5 16.5H35.5V35.5H28.5Z" fill="${gold}" stroke="${EDGE}" stroke-width=".7"/></g>
      <path d="M29.2 17.2V34.8" stroke="#fff" stroke-opacity=".7" stroke-width=".45"/>
      ${rivet(k, 32, 21, 1.2)}${rivet(k, 32, 31, 1.2)}`;
  },

  8: k => {
    const gw = goldWing(k);
    const back = k.grad('owB', [[0, '#f1dfa8'], [.3, '#d0a94e'], [.6, '#a98030'], [.85, '#8a6418'], [1, '#4c3408']], 'd');
    const W1 = 'M20 26C13 14 5 8 0 7C1.5 11 1.5 14 0.5 17C3 17 4 20 3 23C6 23 7 26 6 29C9 29 10 32 9 35C12 35 13 38 12 41L22 34Z';
    const W2 = 'M21 26C16 19 10 15.5 5 15.5C6 18.5 6 21 5 23C8 23 9 26 8 28C11 28 12 31 11 33L22 31Z';
    const W3 = 'M21.5 25.5C18.5 21.5 14.5 20 11 20C12 22 12 24 11 25.5C14 25.5 15 27.5 15 29.5L22 28Z';
    const rows = [[W1, back], [W2, gw], [W3, gw]];
    const wingSide = s => rows.map(([d, f]) => `<g ${k.shadow}><path d="${s === 'r' ? flipX(d) : d}" fill="${f}" stroke="${EDGE}" stroke-width=".8" stroke-linejoin="round"/></g>`).join('')
      + ['M17 18C12 13 7 11 2 11', 'M18 23C13 20 8 19.5 4 20', 'M18 28C14 25.5 10 25 7 25.5'].map(g => groove(s === 'r' ? flipX(g) : g, .55)).join('');
    const leaves = side => Array.from({ length: 8 }, (_, i) => {
      const a = (102 + i * 17) * Math.PI / 180, x = 32 + 21.5 * Math.cos(a), y = 35 + 21.5 * Math.sin(a);
      const rot = (a * 180) / Math.PI + 90 + 28;
      return side === 'l' ? leaf(k, x, y, rot) : leaf(k, 64 - x, y, -rot);
    }).join('');
    const gemC = k.grad('gc', [[0, '#eaf5ff'], [.4, '#7fb6f2'], [1, '#1b4f9a']], 'd');
    return `${wingSide('l')}${wingSide('r')}
      <path d="M23 53C14 48 10 37 13.5 25.5" fill="none" stroke="#5e3d0e" stroke-width="1.2"/>
      <path d="M41 53C50 48 54 37 50.5 25.5" fill="none" stroke="#5e3d0e" stroke-width="1.2"/>
      <g ${k.shadow}>${leaves('l')}${leaves('r')}</g>
      <g ${k.shadow}><path d="M25.5 19L28 10L32 3.5L36 10L38.5 19Z" fill="${k.grad('swG', P.goldBar, 'v')}" stroke="${EDGE}" stroke-width=".8" stroke-linejoin="round"/></g>
      <path d="M32 6.5L35 11L32 15.5L29 11Z" fill="${gemC}" stroke="${EDGE}" stroke-width=".5"/><path d="M32 6.5L29 11H32Z" fill="#fff" fill-opacity=".6"/>
      ${plate(k, PAL.white, MEDAL, { name: 'm', cx: 32, cy: 34, k1: .87, k2: .73 })}
      <g ${k.shadow}><path d="${BOLT}" fill="${k.grad('bolt', [[0, '#fff8d6'], [.3, '#ffe066'], [.55, '#e8a91a'], [.75, '#f2bf3a'], [1, '#8f5a00']], 'd')}" stroke="${EDGE}" stroke-width=".8" stroke-linejoin="round"/></g>
      <path d="M36 19.6L25.5 35.4" stroke="#fff" stroke-opacity=".9" stroke-width=".6"/><path d="M33.5 31.6L28.2 48.5" stroke="#fff" stroke-opacity=".5" stroke-width=".5"/>
      ${sparkle(55, 8, 3)}${sparkle(9, 50, 2.4)}${sparkle(43, 22, 1.4)}`;
  },

  2: k => `${shield(k, P.silver)}
    ${spear(k, 'translate(32 33) rotate(-38)')}${spear(k, 'translate(32 33) rotate(38)')}`,
  3: k => `${shield(k, P.gold)}
    ${sword(k, 'translate(32 34) rotate(-42)')}${sword(k, 'translate(32 34) rotate(42)')}
    ${crown(k)}`,
};

// ---------- simplified chip versions (no gradients beyond two tones) ----------

const S_OUT = 'M32 6L52 12V30C52 44 43 52 32 58C21 52 12 44 12 30V12Z';
const S_IN = 'M32 14L45 18V31C45 40 40 46 32 50C24 46 19 40 19 31V18Z';
const smallShield = (rimHi, rimLo, inL, inR, id) => `
  <defs><linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset=".45" stop-color="${rimHi}"/><stop offset=".55" stop-color="${rimLo}"/></linearGradient>
  <clipPath id="${id}c"><path d="${S_IN}"/></clipPath></defs>
  <path d="${S_OUT}" fill="url(#${id}r)" stroke="${EDGE}" stroke-width="2.4" stroke-linejoin="round"/>
  <g clip-path="url(#${id}c)"><rect width="32" height="64" fill="${inL}"/><rect x="32" width="32" height="64" fill="${inR}"/></g>`;

const SMALL = {
  0: id => `${smallShield('#9aa0a7', '#41464c', '#8a5c34', '#6b4426', id)}
    <path d="M25.5 15V48M32 14V50M38.5 15V48" stroke="${EDGE}" stroke-width="2"/>
    <path d="M18 29H46" stroke="#5a6067" stroke-width="4"/><path d="M18 29H46" stroke="${EDGE}" stroke-width="1" transform="translate(0 2.4)"/>`,
  1: id => `${smallShield('#e0a86f', '#6e4019', '#c08550', '#8f5a2c', id)}
    <g transform="translate(31 35) rotate(32)">
      <path d="M0 -27V31" stroke="${EDGE}" stroke-width="7" stroke-linecap="round"/><path d="M0 -26V30" stroke="#a9784a" stroke-width="3.4"/>
      <path d="M2 -30L9 -30C13 -36 19 -38.5 24 -37.5C20 -28 20 -13 24 -4C19 -3 13 -5.5 9 -11.5L2 -11.5Z" fill="#cfd4d9" stroke="${EDGE}" stroke-width="2.4" stroke-linejoin="round"/></g>`,
  4: id => `<path d="M18 17L0 13L5 24L1 27L13 35Z" fill="#c9ced4" stroke="${EDGE}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M46 17L64 13L59 24L63 27L51 35Z" fill="#c9ced4" stroke="${EDGE}" stroke-width="2.2" stroke-linejoin="round"/>
    ${smallShield('#c4ead8', '#3b6e5a', '#8cc4ab', '#5f957d', id)}
    <path d="M32 24L39 34L32 44L25 34Z" fill="#e3e7eb" stroke="${EDGE}" stroke-width="2"/>
    <path d="M22 15L23 3L28 8L32 1L36 8L41 3L42 15Z" fill="#f0cf6a" stroke="${EDGE}" stroke-width="2.2" stroke-linejoin="round"/>`,
  5: () => `<path d="M8 22L19 6H45L56 22L32 61Z" fill="#5f9fe0" stroke="${EDGE}" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M8 22L19 6H32V22Z" fill="#cfe6ff"/><path d="M32 22V61L8 22Z" fill="#8cc0f5"/><path d="M32 22V61L56 22Z" fill="#2a5ea3"/>
    <path d="M8 22H56" stroke="${EDGE}" stroke-width="1.6"/>
    <path d="M8 22L19 6H45L56 22L32 61Z" fill="none" stroke="${EDGE}" stroke-width="2.6" stroke-linejoin="round"/>
    <circle cx="8" cy="22" r="4" fill="#9aa1a9" stroke="${EDGE}" stroke-width="2"/><circle cx="56" cy="22" r="4" fill="#9aa1a9" stroke="${EDGE}" stroke-width="2"/>`,
  6: id => `${smallShield('#c6a3ea', '#45226e', '#8d5dc4', '#5c378a', id)}
    <path d="M31 18C28 12 29 6 33 1C33 6 37 7 41 5C39 10 37 15 34 18Z" fill="#a868e8" stroke="${EDGE}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M20 24C20 20 25 17.5 32 17.5C39 17.5 44 20 44 24V46C44 50 38 53 32 53.5C26 53 20 50 20 46Z" fill="#9aa1a9" stroke="${EDGE}" stroke-width="2.2"/>
    <path d="M32 17.5C25 17.5 20 20 20 24V46C20 50 26 53 32 53.5Z" fill="#cdd2d8"/>
    <path d="M22 30H42V34.5H22Z" fill="${EDGE}"/>
    <path d="M30.5 18V53H33.5V18Z" fill="#e0b84f"/>`,
  7: () => `<path d="M32 -1C36 5 42 5 43 10C48 7 53 12 52 17C57 19 58 26 54 30L50 44H14L10 30C6 26 7 19 12 17C11 12 16 7 21 10C22 5 28 5 32 -1Z" fill="#f08a2a" stroke="${EDGE}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M32 7C35 12 40 12 40 17C43 19 42 24 40 26H24C22 24 21 19 24 17C24 12 29 12 32 7Z" fill="#ffe27a"/>
    <path d="M4 22C9 17 15 16 21 17L22 46C16 45 10 47 6 50Z" fill="#b03a31" stroke="${EDGE}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M60 22C55 17 49 16 43 17L42 46C48 45 54 47 58 50Z" fill="#b03a31" stroke="${EDGE}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M32 34V61" stroke="${EDGE}" stroke-width="8" stroke-linecap="round"/><path d="M32 35V59" stroke="#76482a" stroke-width="4"/>
    <path d="M14 18L18 16H46L50 18L52 26L50 34L46 36H18L14 34L12 26Z" fill="#b9c0c7" stroke="${EDGE}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M28 16H36V36H28Z" fill="#e0b84f" stroke="${EDGE}" stroke-width="1.6"/>`,
  8: () => `<path d="M20 26L0 8L4 20L0 22L8 32L5 35L15 40L22 34Z" fill="#f1dfa8" stroke="${EDGE}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M44 26L64 8L60 20L64 22L56 32L59 35L49 40L42 34Z" fill="#f1dfa8" stroke="${EDGE}" stroke-width="2.2" stroke-linejoin="round"/>
    <circle cx="32" cy="35" r="18" fill="#d0a94e" stroke="${EDGE}" stroke-width="2.4"/>
    <circle cx="32" cy="35" r="12.5" fill="#f4ecd8"/>
    <path d="M37 22L25 37H31.5L27 50L40 32H34L39 22Z" fill="#f2bf3a" stroke="${EDGE}" stroke-width="2" stroke-linejoin="round"/>`,
  2: id => `${smallShield('#e3e7eb', '#7d848d', '#b9c0c8', '#8a919a', id)}
    ${[-38, 38].map(a => `<g transform="translate(32 33) rotate(${a})">
      <path d="M0 -18V30" stroke="${EDGE}" stroke-width="6" stroke-linecap="round"/>
      <path d="M0 -18V29" stroke="#a9784a" stroke-width="3"/>
      <path d="M0 -40L7 -25L0 -18L-7 -25Z" fill="#e8ecf0" stroke="${EDGE}" stroke-width="2.2" stroke-linejoin="round"/></g>`).join('')}`,
  3: id => `${smallShield('#f3d98a', '#8e6120', '#dcb558', '#a6772b', id)}
    ${[-42, 42].map(a => `<g transform="translate(32 34) rotate(${a})">
      <path d="M0 -36L5 -29V5H-5V-29Z" fill="#e3e7eb" stroke="${EDGE}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M-12 7.5H12" stroke="${EDGE}" stroke-width="7" stroke-linecap="round"/>
      <path d="M-11 7.5H11" stroke="#dcb558" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M0 10V22" stroke="${EDGE}" stroke-width="6" stroke-linecap="round"/></g>`).join('')}
    <path d="M22 15L23 3L28 8L32 1L36 8L41 3L42 15Z" fill="#f0cf6a" stroke="${EDGE}" stroke-width="2.2" stroke-linejoin="round"/>`,
};

export function badge(index, size = 36) {
  const id = `nb${++n}`;
  if (size < 30 && SMALL[index]) {
    return `<svg class="badge" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">${SMALL[index](id)}</svg>`;
  }
  const k = kit(id);
  const body = FULL[index](k);
  return `<svg class="badge" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" overflow="visible">
    <defs>${k.defs.join('')}</defs>${body}</svg>`;
}
