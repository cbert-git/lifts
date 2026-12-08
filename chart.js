// Tiny SVG line chart. points: [{ date: 'YYYY-MM-DD', value: number }]

const W = 340, H = 200, L = 44, R = 14, T = 12, B = 26;

const dayNum = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
// Dates carry the year when the chart crosses a year or isn't this year. The formats are built
// once (toLocaleDateString builds one per call: ~0.3 ms per point).
const DAY = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const DAY_YEAR = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const short = (s, withYear) => {
  const [y, m, d] = s.split('-').map(Number);
  return (withYear ? DAY_YEAR : DAY).format(new Date(y, m - 1, d));
};
const num = v => (v >= 10000 ? `${Math.round(v / 100) / 10}k` : String(Math.round(v * 10) / 10));

function niceMax(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map(m => m * p).find(n => n >= v);
}

// opts.goal draws a dashed line at that value (the axis stretches to include it).
export function lineChart(points, unit, opts = {}) {
  if (!points.length) return '<p class="muted">No sets logged for this exercise yet.</p>';

  const times = points.map(p => dayNum(p.date));
  const thisYear = String(new Date().getFullYear());
  const yr = points.some(p => !p.date.startsWith(thisYear));
  const t0 = Math.min(...times), t1 = Math.max(...times);
  const goal = opts.goal > 0 ? opts.goal : null;
  const vmax = niceMax(Math.max(...points.map(p => p.value), goal ?? 0));
  const x = t => (t1 === t0 ? (L + W - R) / 2 : L + ((t - t0) / (t1 - t0)) * (W - L - R));
  const y = v => T + (1 - v / vmax) * (H - T - B);

  let grid = '';
  for (let i = 0; i <= 4; i++) {
    const v = (vmax * i) / 4;
    grid += `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/>`;
    grid += `<text class="axis" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${num(v)}</text>`;
  }

  const goalLine = goal === null ? ''
    : `<line class="goal-line" x1="${L}" x2="${W - R}" y1="${y(goal)}" y2="${y(goal)}"/>`
      + `<text class="goal-label" x="${W - R}" y="${y(goal) - 5}" text-anchor="end">Goal ${num(goal)}</text>`;

  const xy = points.map((p, i) => [x(times[i]), y(p.value)]);
  const path = xy.map(([px, py], i) => `${i ? 'L' : 'M'}${px},${py}`).join(' ');
  const dots = points.map((p, i) =>
    `<g data-action="point" data-label="${short(p.date, yr)}: ${num(p.value)} ${unit}">` +
    `<circle class="hit" cx="${xy[i][0]}" cy="${xy[i][1]}" r="12"/>` +
    `<circle class="dot" cx="${xy[i][0]}" cy="${xy[i][1]}" r="4"/></g>`).join('');

  const first = points[0].date, last = points[points.length - 1].date;
  const xLabels = first === last
    ? `<text class="axis" x="${x(t0)}" y="${H - 6}" text-anchor="middle">${short(first, yr)}</text>`
    : `<text class="axis" x="${L}" y="${H - 6}">${short(first, yr)}</text>` +
      `<text class="axis" x="${W - R}" y="${H - 6}" text-anchor="end">${short(last, yr)}</text>`;

  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${grid}${goalLine}<path class="line" d="${path}"/>${dots}${xLabels}</svg>`;
}
