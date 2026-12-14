// Outline icons from Tabler Icons 3.56.0 (MIT, see assets/tabler/LICENSE), copied in so they work offline.
// Only the icons the app uses. They take the text color (currentColor) and a fixed size.
const P = {
  'barbell': 'M2 12h1|M6 8h-2a1 1 0 0 0 -1 1v6a1 1 0 0 0 1 1h2|M6 7v10a1 1 0 0 0 1 1h1a1 1 0 0 0 1 -1v-10a1 1 0 0 0 -1 -1h-1a1 1 0 0 0 -1 1|M9 12h6|M15 7v10a1 1 0 0 0 1 1h1a1 1 0 0 0 1 -1v-10a1 1 0 0 0 -1 -1h-1a1 1 0 0 0 -1 1|M18 8h2a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-2|M22 12h-1',
  'bolt': 'M13 3l0 7l6 0l-8 11l0 -7l-6 0l8 -11',
  'calendar-week': 'M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12|M16 3v4|M8 3v4|M4 11h16|M7 14h.013|M10.01 14h.005|M13.01 14h.005|M16.015 14h.005|M13.015 17h.005|M7.01 17h.005|M10.01 17h.005',
  'check': 'M5 12l5 5l10 -10',
  'clipboard-list': 'M9 5h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2h-2|M9 5a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2|M9 12l.01 0|M13 12l2 0|M9 16l.01 0|M13 16l2 0',
  'download': 'M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2|M7 11l5 5l5 -5|M12 4l0 12',
  'medal': 'M12 4v3m-4 -3v6m8 -6v6|M12 18.5l-3 1.5l.5 -3.5l-2 -2l3 -.5l1.5 -3l1.5 3l3 .5l-2 2l.5 3.5l-3 -1.5',
  'palette': 'M12 21a9 9 0 0 1 0 -18c4.97 0 9 3.582 9 8c0 1.06 -.474 2.078 -1.318 2.828c-.844 .75 -1.989 1.172 -3.182 1.172h-2.5a2 2 0 0 0 -1 3.75a1.3 1.3 0 0 1 -1 2.25|M7.5 10.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0|M11.5 7.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0|M15.5 10.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0',
  'scale': 'M7 20l10 0|M6 6l6 -1l6 1|M12 3l0 17|M9 12l-3 -6l-3 6a3 3 0 0 0 6 0|M21 12l-3 -6l-3 6a3 3 0 0 0 6 0',
  'trending-up': 'M3 17l6 -6l4 4l8 -8|M14 7l7 0l0 7',
  'target': 'M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0|M7 12a5 5 0 1 0 10 0a5 5 0 1 0 -10 0|M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0',
  'trophy': 'M8 21l8 0|M12 17l0 4|M7 4l10 0|M17 4v8a5 5 0 0 1 -10 0v-8|M3 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0|M17 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
  'users': 'M5 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0|M3 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2|M16 3.13a4 4 0 0 1 0 7.75|M21 21v-2a4 4 0 0 0 -3 -3.85',
  'upload': 'M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2|M7 9l5 -5l5 5|M12 4l0 12',
  'weight': 'M9 6a3 3 0 1 0 6 0a3 3 0 1 0 -6 0|M6.835 9h10.33a1 1 0 0 1 .984 .821l1.637 9a1 1 0 0 1 -.984 1.179h-13.604a1 1 0 0 1 -.984 -1.179l1.637 -9a1 1 0 0 1 .984 -.821',
};

// <svg> for a named icon. Decorative by default (the text next to it is the label).
export function icon(name, size = 20, cls = '') {
  const d = P[name];
  if (!d) return '';
  return `<svg class="ti${cls ? ` ${cls}` : ''}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor"`
    + ` stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">`
    + d.split('|').map(p => `<path d="${p}"/>`).join('') + '</svg>';
}
