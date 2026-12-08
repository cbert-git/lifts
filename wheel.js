// In-app color wheel: hue around the circle, saturation from the middle out, and a brightness
// slider. Calls onChange while dragging (once per frame) so the app can update live.
import { hsvToHex, hexToHsv } from './theme.js';

const SIZE = 240;   // CSS px
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Opens the wheel. Resolves when closed; onChange/onDone/onCancel do the work.
// `extra` adds a button (e.g. "Use default") that ends like Done with its own color.
export function openWheel({ title, color, onChange, onDone, onCancel, extra }) {
  if (document.querySelector('.wheel-wrap')) return;
  let [h, s, v] = hexToHsv(color);
  if (v < 0.05) v = 0.05;   // keep the wheel readable when starting from near-black
  const lastFocus = document.activeElement;
  const wrap = document.createElement('div');
  wrap.className = 'wheel-wrap';
  wrap.innerHTML = `<div class="backdrop" data-close></div>
    <div class="sheet wheel-sheet" role="dialog" aria-modal="true" aria-labelledby="wheel-title">
      <h3 id="wheel-title">${esc(title)}</h3>
      <div class="wheel" tabindex="0" role="slider" aria-label="Color: arrow keys change hue and strength">
        <canvas width="${SIZE * 2}" height="${SIZE * 2}"></canvas><span class="wheel-knob"></span></div>
      <label class="bright"><span class="muted">Brightness</span>
        <input type="range" min="5" max="100" step="1" aria-label="Brightness"></label>
      <div class="wheel-now"><span class="wheel-chip"></span><span class="wheel-hex"></span></div>
      <div class="row">
        <button class="btn" data-cancel>Cancel</button>
        ${extra ? `<button class="btn" data-extra>${esc(extra.label)}</button>` : ''}
        <button class="btn primary" data-done>Done</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);

  const wheel = wrap.querySelector('.wheel'), canvas = wrap.querySelector('canvas'), knob = wrap.querySelector('.wheel-knob');
  const range = wrap.querySelector('input[type=range]'), chip = wrap.querySelector('.wheel-chip'), hexEl = wrap.querySelector('.wheel-hex');
  const ctx = canvas.getContext('2d');
  range.value = Math.round(v * 100);

  // Paint the disc for the current brightness.
  let paintedV = -1;
  function paint() {
    if (paintedV === v) return;
    paintedV = v;
    const n = canvas.width, r = n / 2, img = ctx.createImageData(n, n), px = img.data;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const dx = x - r + 0.5, dy = y - r + 0.5, dist = Math.hypot(dx, dy);
        if (dist > r) continue;
        const hex = hsvToHex((Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360, Math.min(1, dist / r), v);
        const i = (y * n + x) * 4;
        px[i] = parseInt(hex.slice(1, 3), 16); px[i + 1] = parseInt(hex.slice(3, 5), 16); px[i + 2] = parseInt(hex.slice(5, 7), 16);
        px[i + 3] = dist > r - 1 ? Math.round(255 * (r - dist)) : 255;   // soft edge
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  // Show the current color, and tell the app (at most once per frame).
  let frame = 0;
  const current = () => hsvToHex(h, s, v);
  function update() {
    const hex = current(), a = h * Math.PI / 180, rad = SIZE / 2 * s;
    knob.style.transform = `translate(${SIZE / 2 + Math.cos(a) * rad}px, ${SIZE / 2 + Math.sin(a) * rad}px)`;
    knob.style.background = hex;
    chip.style.background = hex;
    hexEl.textContent = hex;
    wheel.setAttribute('aria-valuetext', hex);
    paint();
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; onChange(current()); });
  }

  // Drag on the wheel (touch or mouse). Points outside the disc snap to its edge.
  function fromPointer(e) {
    const b = canvas.getBoundingClientRect(), dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height / 2);
    h = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
    s = Math.min(1, Math.hypot(dx, dy) / (b.width / 2));
    update();
  }
  let dragging = null;
  wheel.addEventListener('pointerdown', e => {
    dragging = e.pointerId;
    try { wheel.setPointerCapture(e.pointerId); } catch { /* keeps working without capture */ }
    wheel.focus({ preventScroll: true });
    fromPointer(e);
    e.preventDefault();
  });
  wheel.addEventListener('pointermove', e => { if (e.pointerId === dragging) fromPointer(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) wheel.addEventListener(t, e => { if (e.pointerId === dragging) dragging = null; });
  wheel.addEventListener('keydown', e => {
    const step = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[e.key];
    if (!step) return;
    e.preventDefault();
    h = (h + step[0] + 360) % 360;
    s = Math.min(1, Math.max(0, s + step[1]));
    update();
  });
  range.addEventListener('input', () => { v = Number(range.value) / 100; update(); });

  function close(fn, hex) {
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('hashchange', onHash);
    cancelAnimationFrame(frame);
    wrap.remove();
    if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
    fn(hex);
  }
  const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(onCancel); } };
  const onHash = () => close(onCancel);
  wrap.addEventListener('click', e => {
    if (e.target.hasAttribute('data-close') || e.target.closest('[data-cancel]')) close(onCancel);
    else if (e.target.closest('[data-done]')) close(onDone, current());
    else if (e.target.closest('[data-extra]')) close(extra.action);
  });
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('hashchange', onHash);
  update();
  wheel.focus({ preventScroll: true });
}
