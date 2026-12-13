// Full-screen rank-up animation. No libraries, works offline.
// Old rank shakes harder and harder while cracks spread, shatters along the cracks,
// and the new rank is revealed behind it (~4 s). Skip closes at once; Continue ends it.

import { badge, RANK_COLORS } from './badges.js';
import { RANKS } from './ranks.js';

const SHAKE_MS = 2600;      // shaking + cracks
const REVEAL_MS = 3300;     // new badge pops in
const CONTINUE_MS = 4000;   // Continue button appears
const MAX_SHAKE = 14;       // px at the end of the shake
const TAP_GRACE_MS = 500;   // screen taps before this don't skip

let active = null;

// Level-up sound, loaded once so it starts the moment the screen opens. Skip stops it.
const sound = new Audio('levelup.mp3');
sound.preload = 'auto';

// The app was in the background (phone locked) while it played: timers and animations were paused.
// Jump to where it should be by now; it stays open and Skip / Continue work.
export function rankUpCatchUp() { active?.catchUp(); }

const rand = (a, b) => a + Math.random() * (b - a);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pts = list => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

function layer(index, cls, lift, kicker) {
  const c = RANK_COLORS[index];
  return `<div class="ru-layer ${cls}" style="--light:${c.light};--dark:${c.dark};--ink:${c.ink}">
    <div class="ru-stack">
      ${kicker ? '<div class="ru-kicker ru-text">Rank up</div>' : ''}
      <div class="ru-badge">${badge(index, 180)}</div>
      <div class="ru-lift ru-text">${esc(lift)}</div>
      <div class="ru-rank ru-text">${RANKS[index]}</div>
    </div>
  </div>`;
}

// Jagged rays out from the centre, all with the same number of points, plus a ring
// through point `ring` of every ray. Shards are the wedges between neighbouring rays,
// split at the ring, so their edges are exactly the crack lines.
function crackGeometry(cx, cy, w, h) {
  const n = 9 + Math.floor(Math.random() * 3);
  const reach = Math.hypot(w, h) * 1.3;
  const ringR = Math.min(w, h) * 0.3;
  const radii = [0, ringR * 0.5, ringR];
  while (radii[radii.length - 1] < reach) radii.push(radii[radii.length - 1] * 1.55 + 40);
  const rays = [];
  for (let i = 0; i < n; i++) {
    const base = (i / n) * Math.PI * 2 + rand(-0.25, 0.25) * ((Math.PI * 2) / n);
    rays.push(radii.map((r, k) => {
      if (k === 0) return [cx, cy];
      const a = base + rand(-0.13, 0.13) * (k < radii.length - 1 ? 1 : 0.3);
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    }));
  }
  return { rays, ring: 2 };
}

function shardPolygons({ rays, ring }) {
  const out = [];
  rays.forEach((a, i) => {
    const b = rays[(i + 1) % rays.length];
    out.push([...a.slice(0, ring + 1), ...b.slice(1, ring + 1).reverse()]);   // inner piece
    out.push([...a.slice(ring), ...b.slice(ring).reverse()]);                 // outer piece
  });
  return out;
}

// goodBoy: show big "Good Boy" text on top (Settings switch). It never takes taps.
// sound: play the level-up sound (Settings switch; false = muted).
export function playRankUp({ from, to, lift, goodBoy = false, sound: withSound = true }) {
  if (active) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lastFocus = document.activeElement;
  const timers = [], anims = [];
  let raf = 0;

  const root = document.createElement('div');
  root.className = 'rankup';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', `Rank up: ${lift}, ${RANKS[from]} to ${RANKS[to]}${goodBoy ? '. Good Boy' : ''}`);
  root.innerHTML = `
    ${layer(to, 'ru-new', lift, true)}
    <div class="ru-old">${layer(from, '', lift, false)}<svg class="ru-cracks" aria-hidden="true"></svg></div>
    <button class="ru-skip" type="button">Skip</button>
    <button class="ru-continue" type="button" hidden>Continue</button>
    ${goodBoy ? `<div class="good-boy${reduce ? ' gb-still' : ''}" aria-hidden="true">Good Boy</div>` : ''}`;
  document.body.appendChild(root);
  document.body.classList.add('ru-open');
  if (withSound) {
    sound.currentTime = 0;
    sound.play().catch(() => {});   // blocked or unavailable: the screen plays silently
  }

  const oldWrap = root.querySelector('.ru-old');
  const fresh = root.querySelector('.ru-new');
  const skip = root.querySelector('.ru-skip');
  const cont = root.querySelector('.ru-continue');
  const steps = [];   // every later() step, so catchUp can run the due ones at once, in order
  const later = (ms, fn) => {
    const step = { at: ms, done: false, run() { if (step.done) return; step.done = true; clearTimeout(step.id); fn(); } };
    step.id = setTimeout(step.run, ms);
    timers.push(step.id);
    steps.push(step);
  };
  let stepAt = null;   // while catchUp runs a late step: the time that step was due
  const anim = (el, frames, opts) => {
    const a = el.animate(frames, opts);
    anims.push({ a, at: stepAt ?? performance.now() - openedAt });   // when it started, on the screen's clock
    return a;
  };

  function close() {
    timers.forEach(clearTimeout);
    cancelAnimationFrame(raf);
    anims.forEach(x => x.a.cancel());
    sound.pause();
    document.removeEventListener('keydown', onKey, true);
    root.remove();
    document.body.classList.remove('ru-open');
    active = null;
    lastFocus?.focus?.({ preventScroll: true });
  }
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
  }
  skip.addEventListener('click', close);
  cont.addEventListener('click', close);
  // A tap anywhere skips while it's animating. Taps in the first half second are ignored,
  // so the tap that saved the set can't skip it; once Continue shows, only Continue closes.
  const openedAt = performance.now();
  root.addEventListener('pointerup', e => {
    if (e.target.closest('button')) return;
    if (performance.now() - openedAt < TAP_GRACE_MS || !cont.hidden) return;
    close();
  });
  document.addEventListener('keydown', onKey, true);
  skip.focus({ preventScroll: true });
  active = {
    close,
    catchUp() {
      const t = performance.now() - openedAt;
      if (t >= SHAKE_MS) cancelAnimationFrame(raf);
      steps.filter(s => s.at <= t).sort((x, y) => x.at - y.at).forEach(s => { stepAt = s.at; s.run(); stepAt = null; });
      // Animations that should be over by now jump to their end.
      for (const { a, at } of anims) {
        try { if (a.playState !== 'finished' && at + a.effect.getComputedTiming().endTime <= t) a.finish(); } catch { /* cancelled */ }
      }
    },
  };

  // New rank's badge and text start hidden; they're revealed at the end.
  const newBadge = fresh.querySelector('.ru-badge');
  const newText = [...fresh.querySelectorAll('.ru-text')];
  [newBadge, ...newText].forEach(el => { el.style.opacity = '0'; });

  function showContinue() {
    skip.hidden = true;
    cont.hidden = false;
    cont.focus({ preventScroll: true });
    anim(cont, [{ opacity: 0, transform: 'translate(-50%, 12px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }],
      { duration: 300, easing: 'ease-out', fill: 'both' });
  }
  function reveal(popMs) {
    anim(newBadge, [
      { opacity: 0, transform: 'scale(.4)' },
      { opacity: 1, transform: 'scale(1.12)', offset: 0.7 },
      { opacity: 1, transform: 'scale(1)' },
    ], { duration: popMs, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' });
    newText.forEach((el, i) => anim(el, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
      { duration: 400, delay: popMs * 0.5 + i * 90, easing: 'ease-out', fill: 'both' }));
  }

  // Reduced motion: no shaking, cracks or flying pieces — just a cross-fade.
  if (reduce) {
    later(300, () => {
      anim(oldWrap, [{ opacity: 1 }, { opacity: 0 }], { duration: 800, fill: 'forwards' });
      reveal(500);
    });
    later(1500, showContinue);
    return;
  }

  // --- Cracks -------------------------------------------------------------
  const W = window.innerWidth, H = window.innerHeight;
  const b = oldWrap.querySelector('.ru-badge').getBoundingClientRect();
  const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
  const geo = crackGeometry(cx, cy, W, H);
  const svg = oldWrap.querySelector('.ru-cracks');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const lines = [
    ...geo.rays.map(r => r.slice(0, -1)),                      // rays (stop before the far point)
    [...geo.rays.map(r => r[geo.ring]), geo.rays[0][geo.ring]], // ring, closed
  ];
  svg.innerHTML = lines.map(l =>
    `<polyline class="ru-crack-dark" pathLength="1" points="${pts(l)}"/><polyline class="ru-crack" pathLength="1" points="${pts(l)}"/>`).join('');
  const polys = [...svg.querySelectorAll('polyline')];
  const rayCount = geo.rays.length;
  polys.forEach((p, i) => {
    const line = Math.floor(i / 2), isRing = line === rayCount;
    const delay = isRing ? 1750 : 250 + (line / rayCount) * 1400 + rand(0, 120);
    anim(p, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
      { duration: isRing ? 650 : 750, delay, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'both' });
  });

  // --- Shake, harder and harder ------------------------------------------
  const t0 = performance.now();
  (function shake(now) {
    const t = now - t0;
    if (t >= SHAKE_MS) { oldWrap.style.transform = ''; return; }
    const amp = MAX_SHAKE * (t / SHAKE_MS) ** 2;
    oldWrap.style.transform = `translate(${rand(-amp, amp)}px, ${rand(-amp, amp)}px) rotate(${rand(-amp, amp) * 0.06}deg)`;
    raf = requestAnimationFrame(shake);
  })(t0);

  // --- Shatter along the cracks -------------------------------------------
  later(SHAKE_MS, () => {
    cancelAnimationFrame(raf);
    oldWrap.style.transform = '';
    // Pieces are copies of the cracked old screen with every crack fully drawn.
    const snapshot = oldWrap.cloneNode(true);
    snapshot.querySelectorAll('polyline').forEach(p => { p.style.strokeDashoffset = '0'; });
    const shards = document.createElement('div');
    shards.className = 'ru-shards';
    shardPolygons(geo).forEach(poly => {
      const piece = document.createElement('div');
      piece.className = 'ru-shard';
      piece.style.clipPath = `polygon(${poly.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`;
      piece.appendChild(snapshot.cloneNode(true));
      shards.appendChild(piece);
      const mx = poly.reduce((s, p) => s + p[0], 0) / poly.length, my = poly.reduce((s, p) => s + p[1], 0) / poly.length;
      const len = Math.hypot(mx - cx, my - cy) || 1;
      const dist = rand(0.6, 1.1) * Math.max(W, H);
      piece.style.transformOrigin = `${mx}px ${my}px`;
      anim(piece, [
        { transform: 'translate(0,0) rotate(0deg) scale(1)', opacity: 1 },
        { transform: `translate(${((mx - cx) / len) * dist}px, ${((my - cy) / len) * dist + rand(80, 220)}px) rotate(${rand(-80, 80)}deg) scale(${rand(0.55, 0.9)})`, opacity: 0 },
      ], { duration: rand(750, 1000), easing: 'cubic-bezier(.5,0,.75,.4)', fill: 'forwards' }); // slow break, then fly
    });
    root.insertBefore(shards, skip);
    oldWrap.remove();
    const flash = document.createElement('div');
    flash.className = 'ru-flash';
    root.insertBefore(flash, skip);
    anim(flash, [{ opacity: 0.85 }, { opacity: 0 }], { duration: 350, easing: 'ease-out', fill: 'forwards' });
  });

  later(REVEAL_MS, () => reveal(600));
  later(CONTINUE_MS, showContinue);
}
