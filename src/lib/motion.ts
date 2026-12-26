/**
 * The one motion system for SAHI LMS. Every page change, entrance, chart and pop-up takes its
 * timing from here, so movement feels the same everywhere. Times are in seconds for framer-motion;
 * `ms()` converts them for the browser's own animation API.
 */
export const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const EASE_OUT: [number, number, number, number] = [0.4, 0, 1, 1];
export const EASE_CSS = `cubic-bezier(${EASE.join(',')})`;

export const TIME = {
  /** Leaving: always quicker than arriving. */
  exit: 0.12,
  /** Buttons, menus, tabs, filters. */
  quick: 0.18,
  /** A new page fading in. */
  page: 0.26,
  /** Dialogs and side panels. */
  panel: 0.26,
  /** One block arriving on a page. */
  enter: 0.4,
  /** Charts, bars, rings and counters. */
  draw: 0.6,
};
export const STEP = 0.035;
export const SHIFT = { nudge: 4, block: 10 };

/** The two everyday transitions: `quick` for controls and lists, `soft` for dialogs, marks and moving highlights. */
export const quick = { duration: TIME.quick, ease: EASE };
export const soft = { duration: TIME.panel, ease: EASE };

export const ms = (seconds: number) => Math.round(seconds * 1000);

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

/** Menus that open from a button in the top bar. Set the corner they grow from with an `origin-*` class. */
export const popover = {
  initial: { opacity: 0, y: -SHIFT.nudge, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -SHIFT.nudge, scale: 0.98, pointerEvents: 'none' as const, transition: { duration: TIME.exit, ease: EASE_OUT } },
  transition: { duration: TIME.quick, ease: EASE },
};

let lastPress = { x: 0, y: 0, at: -Infinity };
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (e) => { lastPress = { x: e.clientX, y: e.clientY, at: performance.now() }; }, { capture: true, passive: true });
  window.addEventListener('keydown', () => { lastPress.at = -Infinity; }, { capture: true, passive: true });
}

/** A small step from the middle of the screen towards whatever opened the dialog, so it comes from there and returns there. */
export function dialogOrigin(): { x: number; y: number } {
  if (window.innerWidth < 640) return { x: 0, y: 24 };
  let from: { x: number; y: number } | null = null;
  if (performance.now() - lastPress.at < 1500) from = lastPress;
  else {
    const r = document.activeElement && document.activeElement !== document.body ? document.activeElement.getBoundingClientRect() : null;
    if (r?.width) from = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  if (!from) return { x: 0, y: SHIFT.block };
  const step = (distance: number, limit: number) => Math.round(Math.max(-limit, Math.min(limit, distance * 0.05)));
  return { x: step(from.x - window.innerWidth / 2, 24), y: step(from.y - window.innerHeight / 2, 18) };
}

/**
 * Runs `play` as soon as the element is on screen. Nothing is hidden while it waits, so content
 * stays readable if the observer never fires. Returns a stop function.
 */
export function whenOnScreen(el: Element, play: () => void, margin = 0): () => void {
  const r = el.getBoundingClientRect();
  if (r.top < window.innerHeight - margin && r.bottom > 0) { play(); return () => undefined; }
  if (typeof IntersectionObserver === 'undefined') return () => undefined;
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    observer.disconnect();
    play();
  }, { rootMargin: `0px 0px -${margin}px 0px` });
  observer.observe(el);
  return () => observer.disconnect();
}

/** Browser animation with the shared easing. Does nothing where it is unsupported or motion is reduced. */
export function animateEl(el: Element, frames: Keyframe[], seconds: number, delay = 0, easing = EASE_CSS): Animation | null {
  if (typeof el.animate !== 'function' || prefersReducedMotion()) return null;
  return el.animate(frames, { duration: ms(seconds), delay: ms(delay), easing, fill: 'backwards' });
}

const BLOCKS = '.card, .paper, [data-enter]';

/**
 * Brings the panels of a page in, one short sequence from top to bottom. Works on whatever the page
 * renders, so pages need no animation code of their own. It only ever animates from hidden to the
 * element's normal look; nothing is hidden by a style that a script has to remove.
 */
export function runEntrance(root: HTMLElement): () => void {
  if (prefersReducedMotion() || typeof MutationObserver === 'undefined' || typeof root.animate !== 'function') return () => undefined;
  const seen = new WeakSet<Element>();
  let started = false;
  let timer = 0;

  const collect = () => {
    const fresh: Array<{ el: Element; top: number; left: number }> = [];
    root.querySelectorAll(BLOCKS).forEach((el) => {
      if (seen.has(el) || el.closest('[aria-busy="true"]')) return;
      seen.add(el);
      const outer = el.parentElement?.closest(BLOCKS);
      if (outer && root.contains(outer)) return;
      // A panel that is already on screen with loading bars inside just fills in.
      const r = el.getBoundingClientRect();
      if (r.width && r.top < window.innerHeight && r.bottom > 0) fresh.push({ el, top: r.top, left: r.left });
    });
    if (fresh.length === 0) return;
    if (!started) {
      started = true;
      timer = window.setTimeout(() => observer.disconnect(), 1000);
    }
    fresh.sort((a, b) => (Math.abs(a.top - b.top) > 24 ? a.top - b.top : a.left - b.left));
    fresh.forEach(({ el }, i) => {
      animateEl(el, [{ opacity: 0, transform: `translateY(${SHIFT.block}px)` }, { opacity: 1, transform: 'none' }], TIME.enter, STEP * Math.min(i, 6));
    });
  };

  // Runs before the browser paints, so arriving content is never seen before it moves.
  const observer = new MutationObserver(collect);
  observer.observe(root, { childList: true, subtree: true });
  collect();
  return () => { observer.disconnect(); window.clearTimeout(timer); };
}

/** Parts of a public page further down rise once, each as it comes into view. `data-reveal="items"` treats every child as a part. */
export function runReveal(root: HTMLElement): () => void {
  if (prefersReducedMotion()) return () => undefined;
  const parts = Array.from(root.querySelectorAll('[data-reveal]')).flatMap((el) => (el.getAttribute('data-reveal') === 'items' ? Array.from(el.children) : [el]));
  const stops = parts.map((el) => {
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight) return () => undefined;
    // Neighbours in one row follow each other from left to right.
    const place = Math.min(3, Math.round(((r.left / window.innerWidth) || 0) * 3));
    return whenOnScreen(el, () => {
      animateEl(el, [{ opacity: 0, transform: `translateY(${SHIFT.block + 4}px)` }, { opacity: 1, transform: 'none' }], 0.5, place * 0.07);
    });
  });
  return () => stops.forEach((stop) => stop());
}

/**
 * Opening of the home and sign-in pages. `data-open="3"` arrives third; `data-from` picks where from:
 * below (default), `right`, `above`, `settle` for small cards, or `line`, which draws from left to right.
 */
export function runOpening(root: HTMLElement): () => void {
  const from: Record<string, Keyframe> = {
    below: { opacity: 0, transform: 'translateY(14px)' },
    right: { opacity: 0, transform: 'translateX(16px)' },
    above: { opacity: 0, transform: 'translateY(-18px)' },
    settle: { opacity: 0, transform: 'translateY(10px) scale(0.98)' },
    line: { transform: 'scaleX(0)', transformOrigin: 'left' },
  };
  root.querySelectorAll('[data-open]').forEach((el) => {
    const kind = el.getAttribute('data-from') ?? 'below';
    const start = from[kind] ?? from.below;
    const end: Keyframe = kind === 'line' ? { transform: 'none', transformOrigin: 'left' } : { opacity: 1, transform: 'none' };
    animateEl(el, [start, end], 0.55, Number(el.getAttribute('data-open')) * 0.06);
  });
  return runReveal(root);
}

/* A printout made mid-animation must show everything. */
if (typeof window !== 'undefined') {
  window.addEventListener('beforeprint', () => {
    document.getAnimations?.().forEach((a) => {
      if (a.effect?.getComputedTiming().iterations !== Infinity) { try { a.finish(); } catch { /* already done */ } }
    });
  });
}
