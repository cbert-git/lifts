// Hand-drawn SVG badges for the 9 ranks, fancier as the rank goes up.
// badge(index, size) → SVG string. All drawn in a 64×64 box.

let n = 0;

const pts = arr => arr.map(p => p.map(v => Math.round(v * 10) / 10).join(',')).join(' ');
const star = (cx, cy, count, ro, ri, rot = -90) => pts(Array.from({ length: count * 2 }, (_, i) => {
  const r = i % 2 ? ri : ro, a = ((rot + (i * 180) / count) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}));
const poly = (cx, cy, r, sides, rot = -90) => pts(Array.from({ length: sides }, (_, i) => {
  const a = ((rot + (i * 360) / sides) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}));
const grad = (id, top, bottom) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`;
const sparkle = (x, y, s, fill) =>
  `<path d="M${x} ${y - s}L${x + s / 4} ${y - s / 4}L${x + s} ${y}L${x + s / 4} ${y + s / 4}L${x} ${y + s}L${x - s / 4} ${y + s / 4}L${x - s} ${y}L${x - s / 4} ${y - s / 4}Z" fill="${fill}"/>`;

const SHIELD = 'M32 6L54 13V30C54 45 44 54 32 59C20 54 10 45 10 30V13Z';
const SHIELD_SMALL = 'M32 14L48 19V33C48 45 41 52 32 56C23 52 16 45 16 33V19Z';

const DRAW = [
  // 0 Wood — plain brown disc with grain
  id => `<defs>${grad(id, '#a0703f', '#5c3a1a')}</defs>
    <circle cx="32" cy="32" r="27" fill="url(#${id})" stroke="#4a2e14" stroke-width="2"/>
    <g fill="none" stroke="#4a2e14" stroke-opacity=".55" stroke-width="1.5">
      <path d="M14 24C24 20 40 28 50 22"/><path d="M11 34C22 30 42 38 53 32"/><path d="M15 44C25 40 39 47 49 42"/></g>`,

  // 1 Bronze — disc with outer ring and studs
  id => `<defs>${grad(id, '#f0b27a', '#9a5b26')}${grad(id + 'r', '#b8763a', '#6b3d16')}</defs>
    <circle cx="32" cy="32" r="29" fill="url(#${id}r)"/>
    <circle cx="32" cy="32" r="21" fill="url(#${id})" stroke="#6b3d16" stroke-width="1.5"/>
    ${[0, 90, 180, 270].map(a => `<circle cx="${32 + 25 * Math.cos(a * Math.PI / 180)}" cy="${32 + 25 * Math.sin(a * Math.PI / 180)}" r="1.8" fill="#f3c08f"/>`).join('')}
    <ellipse cx="26" cy="24" rx="8" ry="4" fill="#fff" fill-opacity=".25"/>`,

  // 2 Silver — shield
  id => `<defs>${grad(id, '#f7f9fb', '#9aa3ad')}</defs>
    <path d="${SHIELD}" fill="url(#${id})" stroke="#6b7380" stroke-width="2"/>
    <path d="M32 12L48 17V30C48 41 41 48 32 52C23 48 16 41 16 30V17Z" fill="none" stroke="#6b7380" stroke-opacity=".5" stroke-width="1.5"/>`,

  // 3 Gold — shield with a star
  id => `<defs>${grad(id, '#ffe98a', '#d19a0c')}</defs>
    <path d="${SHIELD}" fill="url(#${id})" stroke="#8f6a06" stroke-width="2"/>
    <path d="M32 12L48 17V30C48 41 41 48 32 52C23 48 16 41 16 30V17Z" fill="none" stroke="#fff6c8" stroke-opacity=".7" stroke-width="1.5"/>
    <polygon points="${star(32, 31, 5, 12, 5)}" fill="#fffbe6" stroke="#8f6a06" stroke-width="1.2"/>`,

  // 4 Platinum — mint hexagon with a faceted gem
  id => `<defs>${grad(id, '#c9fbe6', '#2fb886')}${grad(id + 'g', '#ffffff', '#8ae8c4')}</defs>
    <polygon points="${poly(32, 32, 29, 6)}" fill="url(#${id})" stroke="#1b7f5c" stroke-width="2"/>
    <polygon points="${poly(32, 32, 23, 6)}" fill="none" stroke="#e9fff6" stroke-opacity=".7" stroke-width="1.2"/>
    <polygon points="32,18 44,30 32,46 20,30" fill="url(#${id}g)" stroke="#1b7f5c" stroke-width="1.5"/>
    <path d="M20 30H44M32 18L27 30L32 46L37 30Z" fill="none" stroke="#1b7f5c" stroke-opacity=".6" stroke-width="1"/>
    ${sparkle(46, 18, 4, '#fff')}`,

  // 5 Diamond — blue cut gem with sparkles
  id => `<defs>${grad(id, '#bfe3ff', '#1f63d6')}${grad(id + 'p', '#5aa8ff', '#0d3d99')}</defs>
    <polygon points="12,24 22,11 42,11 52,24" fill="url(#${id})" stroke="#0b347f" stroke-width="1.8" stroke-linejoin="round"/>
    <polygon points="12,24 52,24 32,58" fill="url(#${id}p)" stroke="#0b347f" stroke-width="1.8" stroke-linejoin="round"/>
    <g fill="none" stroke="#e6f3ff" stroke-opacity=".75" stroke-width="1">
      <path d="M22 11L26 24L32 11L38 24L42 11"/><path d="M26 24L32 58L38 24"/><path d="M12 24L32 58M52 24L32 58" stroke-opacity=".3"/></g>
    <polygon points="22,11 32,11 26,24 14,22" fill="#fff" fill-opacity=".3"/>
    ${sparkle(54, 10, 5, '#fff')}${sparkle(9, 42, 3.5, '#cfe8ff')}`,

  // 6 Champion — purple eight-point star with gem and ribbons
  id => `<defs>${grad(id, '#e3c4ff', '#7326c9')}
      <radialGradient id="${id}g" cx=".35" cy=".35" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#d8a8ff"/><stop offset="1" stop-color="#5a149e"/></radialGradient></defs>
    <path d="M24 42L16 62L23 58L27 63L32 46Z" fill="#5a149e"/><path d="M40 42L48 62L41 58L37 63L32 46Z" fill="#5a149e"/>
    <polygon points="${star(32, 29, 8, 27, 15, -90)}" fill="url(#${id})" stroke="#4a0f86" stroke-width="1.8" stroke-linejoin="round"/>
    <polygon points="${star(32, 29, 8, 20, 12, -67.5)}" fill="none" stroke="#f3e6ff" stroke-opacity=".6" stroke-width="1"/>
    <circle cx="32" cy="29" r="8" fill="url(#${id}g)" stroke="#4a0f86" stroke-width="1.5"/>
    ${sparkle(51, 9, 4, '#fff')}`,

  // 7 Titan — red winged shield with a gold crown
  id => `<defs>${grad(id, '#ff8a7a', '#a50f1c')}${grad(id + 'c', '#fff0a0', '#d4a017')}${grad(id + 'w', '#ffd2cc', '#c9303b')}</defs>
    <g fill="url(#${id}w)" stroke="#6e0a12" stroke-width="1.2" stroke-linejoin="round">
      <path d="M17 24C9 20 2 24 1 31C6 30 9 32 11 34C6 36 4 40 5 44C10 41 13 41 17 42Z"/>
      <path d="M47 24C55 20 62 24 63 31C58 30 55 32 53 34C58 36 60 40 59 44C54 41 51 41 47 42Z"/></g>
    <path d="${SHIELD_SMALL}" fill="url(#${id})" stroke="url(#${id}c)" stroke-width="2.5"/>
    <path d="M32 20L42 23.5V33C42 42 37 47 32 50C27 47 22 42 22 33V23.5Z" fill="none" stroke="#ffd0c9" stroke-opacity=".6" stroke-width="1.2"/>
    <polygon points="${star(32, 34, 5, 7, 3)}" fill="url(#${id}c)"/>
    <path d="M21 16L22 5L27.5 10L32 2L36.5 10L42 5L43 16Z" fill="url(#${id}c)" stroke="#8f6a06" stroke-width="1.2" stroke-linejoin="round"/>
    <circle cx="32" cy="12" r="1.8" fill="#c9303b"/>`,

  // 8 Olympian — white disc, gold laurel wreath, rays, star and crown
  id => {
    const leaves = side => [125, 147, 169, 191, 213, 235].map(a => {
      const ang = side ? a : 180 - a, rad = (ang * Math.PI) / 180;
      const x = 32 + 23 * Math.cos(rad), y = 34 + 23 * Math.sin(rad);
      return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="5.2" ry="2.3" transform="rotate(${(ang + (side ? 70 : 110)).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    }).join('');
    const rays = Array.from({ length: 16 }, (_, i) => {
      const a = (i * 22.5 * Math.PI) / 180;
      return `<line x1="${(32 + 20 * Math.cos(a)).toFixed(1)}" y1="${(34 + 20 * Math.sin(a)).toFixed(1)}" x2="${(32 + 31 * Math.cos(a)).toFixed(1)}" y2="${(34 + 31 * Math.sin(a)).toFixed(1)}"/>`;
    }).join('');
    return `<defs>${grad(id, '#fff7d1', '#c99a12')}
        <radialGradient id="${id}w" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ece6d2"/></radialGradient></defs>
      <g stroke="#e8c14a" stroke-opacity=".7" stroke-width="2" stroke-linecap="round">${rays}</g>
      <g fill="url(#${id})" stroke="#8f6a06" stroke-width=".6">${leaves(true)}${leaves(false)}</g>
      <circle cx="32" cy="34" r="16" fill="url(#${id}w)" stroke="url(#${id})" stroke-width="3"/>
      <polygon points="${star(32, 34, 5, 10, 4.3)}" fill="url(#${id})" stroke="#8f6a06" stroke-width="1"/>
      <path d="M23 15L24 6L28.5 10L32 4L35.5 10L40 6L41 15Z" fill="url(#${id})" stroke="#8f6a06" stroke-width="1" stroke-linejoin="round"/>
      ${sparkle(55, 12, 4, '#fff')}${sparkle(9, 54, 3, '#fff3c4')}`;
  },
];

// Each rank's colours, taken from its badge gradient (light → dark), plus a readable text colour.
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

export function badge(index, size = 36) {
  const id = `bdg${n++}`;
  return `<svg class="badge" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">${DRAW[index](id)}</svg>`;
}
