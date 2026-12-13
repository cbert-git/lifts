// 1RM PR moment: big "Good Boy" text over a dimmed screen, shown only when the Settings switch is
// on and a set beats the lift's best estimated 1RM without a rank-up. Closes by itself after
// about 2.5 s; Skip, Esc or a tap closes it sooner. No libraries, works offline.

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SHOW_MS = 2500;
const TAP_GRACE_MS = 500;   // screen taps before this don't close it (the tap that saved the set)
let open = false;
let catchUp = null;

// The app was in the background (phone locked) past the screen's time: close it now.
export function prCatchUp() { catchUp?.(); }

export function playPR({ lift, text }) {
  if (open || document.querySelector('.rankup')) return;
  open = true;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lastFocus = document.activeElement;
  const root = document.createElement('div');
  root.className = 'prup';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', `New 1RM PR: ${lift}, ${text}. Good Boy`);
  root.innerHTML = `
    <div class="pr-card">
      <div class="good-boy pr-good-boy${reduce ? ' gb-still' : ''}" aria-hidden="true">Good Boy</div>
      <div class="pr-line">New 1RM PR · ${esc(lift)} · ${esc(text)}</div>
    </div>
    <button class="pr-skip" type="button">Skip</button>`;
  document.body.appendChild(root);
  document.body.classList.add('ru-open');

  const openedAt = performance.now();
  const timer = setTimeout(close, SHOW_MS);
  catchUp = () => { if (performance.now() - openedAt >= SHOW_MS) close(); };
  function close() {
    clearTimeout(timer);
    document.removeEventListener('keydown', onKey, true);
    root.remove();
    document.body.classList.remove('ru-open');
    open = false;
    catchUp = null;
    if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
  }
  const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  root.querySelector('.pr-skip').addEventListener('click', close);
  root.addEventListener('pointerup', e => {
    if (e.target.closest('button') || performance.now() - openedAt < TAP_GRACE_MS) return;
    close();
  });
  document.addEventListener('keydown', onKey, true);
  root.querySelector('.pr-skip').focus({ preventScroll: true });
}
