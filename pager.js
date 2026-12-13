// Page swiping is native: #pager is a horizontal scroller with CSS scroll snapping (style.css),
// so the browser moves the pages itself, smoothly and off the main thread. This file only
// follows that scroll: it moves the bottom bar with the swipe and reports where it stopped.
//
// It doesn't track fingers: a touchend can be lost (e.g. when the touched element is redrawn),
// which would leave "a finger is down" stuck. Scrolling counts as finished when it ends exactly
// on a page; a finger held mid-swipe is never exactly on a page.

// Scrolling also counts as stopped this long after the last scroll event: the only signal
// without `scrollend`, and a safety net with it (an interrupted scroll may not send one).
const SETTLE_MS = 120, SAFETY_MS = 300;
const GROW = 0.8;        // must match nav a { flex-grow: calc(1 + var(--w) * .8) } in style.css
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * root: the scroll-snapping element holding the pages
 * nav, tabs: the bottom bar and its links, in page order; highlight: the sliding pill behind them
 * onSettle(index): scrolling stopped on this page
 */
export function createPager({ root, nav, tabs, highlight, start = 0, onSettle }) {
  const n = tabs.length, last = n - 1;
  const hasScrollEnd = 'onscrollend' in window;
  let current = start;     // the page it last stopped on, or is sliding to
  let target = null;       // the page a tab tap / Back is sliding to (null: the user is swiping)
  let scrolling = false, timer = 0, queued = false, retries = 0;
  let pageW = 1, barW = 1, barPad = 0;   // measured on start and resize, never while scrolling

  function measure() {
    pageW = root.clientWidth || 1;
    const cs = getComputedStyle(nav);
    barPad = parseFloat(cs.paddingLeft) || 0;
    barW = nav.clientWidth - barPad - (parseFloat(cs.paddingRight) || 0);
  }
  const pos = () => root.scrollLeft / pageW;

  // The bar follows the pages: each tab's --w (0–1), and the highlight in between two tabs.
  // Tab widths come from the flex rule (1 + 0.8·w) instead of being read back from the layout,
  // so a scroll frame never forces a layout.
  function paintNav() {
    queued = false;
    const p = Math.min(last, Math.max(0, pos()));
    const w = tabs.map((_, i) => Math.max(0, 1 - Math.abs(i - p)));
    tabs.forEach((a, i) => a.style.setProperty('--w', w[i].toFixed(3)));
    const total = w.reduce((s, x) => s + 1 + GROW * x, 0);
    const widths = w.map(x => (barW * (1 + GROW * x)) / total);
    const lefts = widths.map((_, i) => barPad + widths.slice(0, i).reduce((s, x) => s + x, 0));
    const i0 = Math.floor(p), i1 = Math.min(last, i0 + 1), f = p - i0;
    highlight.style.width = `${widths[i0] + (widths[i1] - widths[i0]) * f}px`;
    highlight.style.transform = `translateX(${lefts[i0] + (lefts[i1] - lefts[i0]) * f}px)`;
  }
  const queuePaint = () => { if (!queued) { queued = true; requestAnimationFrame(paintNav); } };

  function slide(i, smooth) {
    root.scrollTo({ left: i * pageW, behavior: smooth && !reduceMotion() ? 'smooth' : 'instant' });
  }

  function settle() {
    clearTimeout(timer);
    const p = pos(), i = Math.round(p);
    if (Math.abs(p - i) > 0.01) return;            // mid-swipe or still snapping: more scrolling follows
    if (target !== null && i !== target) {         // stopped short of a tab tap's page: carry on there
      if (retries++ < n) slide(target, true);
      return;
    }
    scrolling = false;
    target = null;
    retries = 0;
    current = i;
    onSettle(i);
  }

  root.addEventListener('scroll', () => {
    scrolling = true;
    queuePaint();
    clearTimeout(timer);
    timer = setTimeout(settle, hasScrollEnd ? SAFETY_MS : SETTLE_MS);
  }, { passive: true });
  if (hasScrollEnd) root.addEventListener('scrollend', settle);
  // The user grabbed the pages: their swipe wins over a slide that was under way.
  const takeOver = () => { target = null; retries = 0; };
  root.addEventListener('touchstart', takeOver, { passive: true });
  root.addEventListener('wheel', takeOver, { passive: true });

  window.addEventListener('resize', () => { measure(); slide(current, false); queuePaint(); });
  measure();
  slide(start, false);
  paintNav();

  return {
    // Slide to page i (tab tap or Back). A newer call simply retargets the slide.
    goTo(i) {
      current = i;
      retries = 0;
      if (!scrolling && Math.abs(root.scrollLeft - i * pageW) < 1) { target = null; return; }
      // Also when already (nearly) there: scrolling to it stops a snap that is heading elsewhere.
      target = i;
      scrolling = true;
      slide(i, true);
      clearTimeout(timer);
      timer = setTimeout(settle, SAFETY_MS);   // in case this scroll sends no events at all
    },
    // The page on screen, or the one the pages are sliding to.
    get page() { return target ?? Math.round(pos()); },
    // The pages are moving: don't redraw anything now.
    get busy() { return scrolling; },
    // A touch was cancelled (the phone locked, or the browser took the touch over): drop a tab
    // tap's slide and check again shortly whether scrolling has stopped. Light on purpose: a swipe
    // that is still going carries on untouched.
    cancelTouch() {
      target = null; retries = 0;
      clearTimeout(timer);
      timer = setTimeout(settle, SAFETY_MS);
    },
    // The app came back (phone unlocked, tab shown): forget any swipe or
    // slide that was under way, and rebuild the scrollers so the browser drops a drag it may still
    // think is going on (iOS can keep one after a lock, and then turns every tap on the pages into
    // "stop scrolling" instead of a click). Lands on the page in view; returns its index.
    reset() {
      clearTimeout(timer);
      target = null; retries = 0; scrolling = false;
      if (root.clientWidth) measure();   // still hidden: keep the last good sizes
      const i = Math.min(last, Math.max(0, Math.round(pos())));
      const pages = [...root.children], tops = pages.map(p => p.scrollTop);
      root.style.overflowX = 'hidden';
      pages.forEach(p => { p.style.overflowY = 'hidden'; });
      void root.offsetWidth;             // apply it, so the native scrollers are torn down
      root.style.overflowX = '';
      pages.forEach((p, k) => { p.style.overflowY = ''; p.scrollTop = tops[k]; });
      current = i;
      slide(i, false);
      paintNav();
      return i;
    },
  };
}
