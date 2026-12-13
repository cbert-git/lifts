// "Goal reached" celebration: a ring fills in the app color, a check draws, then it offers a new
// goal. About 1.6 s. Skip jumps straight to the end; Esc or Done closes. No libraries, works offline.

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const END_MS = 1600;
let open = false;
let catchUp = null;

// The app was in the background (phone locked) past the animation: show its end (Done, New goal).
export function goalCatchUp() { catchUp?.(); }

// Plays once the rank-up or PR screen (if any) has closed, so they never overlap.
export function playGoalReached({ lift, goalText, onNewGoal }) {
  if (open) return;
  open = true;
  const start = () => (document.querySelector('.rankup, .prup') ? setTimeout(start, 250) : show());
  start();

  function show() {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lastFocus = document.activeElement;
    const root = document.createElement('div');
    root.className = `goalup${reduce ? ' gu-done' : ''}`;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', `Goal reached: ${lift}, ${goalText}`);
    root.innerHTML = `
      <div class="gu-card">
        <svg class="gu-ring" viewBox="0 0 120 120" aria-hidden="true">
          <circle class="gu-track" cx="60" cy="60" r="50"/>
          <circle class="gu-fill" cx="60" cy="60" r="50" pathLength="100" transform="rotate(-90 60 60)"/>
          <path class="gu-check" d="M40 61l14 14l27 -29" pathLength="100"/>
        </svg>
        <div class="gu-kicker">Goal reached</div>
        <div class="gu-lift">${esc(lift)}</div>
        <div class="gu-goal">${esc(goalText)}</div>
        <div class="gu-actions">
          <button class="btn" type="button" data-done>Done</button>
          <button class="btn primary" type="button" data-new>Set a new goal</button>
        </div>
      </div>
      <button class="gu-skip" type="button">Skip</button>`;
    document.body.appendChild(root);
    document.body.classList.add('ru-open');

    const skip = root.querySelector('.gu-skip');
    const timer = setTimeout(finish, reduce ? 0 : END_MS);
    const openedAt = performance.now();
    catchUp = () => { if (performance.now() - openedAt >= END_MS) finish(); };
    function finish() {
      clearTimeout(timer);
      root.classList.add('gu-done');
      skip.hidden = true;
      root.querySelector('[data-new]').focus({ preventScroll: true });
    }
    function close(newGoal) {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKey, true);
      root.remove();
      document.body.classList.remove('ru-open');
      open = false;
      catchUp = null;
      if (newGoal) onNewGoal();
      else if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
    }
    const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(false); } };
    root.addEventListener('click', e => {
      if (e.target.closest('.gu-skip')) finish();
      else if (e.target.closest('[data-new]')) close(true);
      else if (e.target.closest('[data-done]')) close(false);
    });
    document.addEventListener('keydown', onKey, true);
    if (reduce) finish(); else skip.focus({ preventScroll: true });
  }
}
