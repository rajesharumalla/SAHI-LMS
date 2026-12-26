import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { VisitProvider } from '../../hooks/useVisit';
import { runEntrance } from '../../lib/motion';

/** Where each history entry was scrolled to, so Back returns to the same place. */
const positions = new Map<string, number>();
/** The page a tab was opened on is already at its top and has the browser's own focus. That is true once. */
let opened = false;

function jumpTo(top: number) {
  window.scrollTo({ top, behavior: 'instant' as ScrollBehavior });
}

/**
 * One visit to one page. It is mounted only after the previous page has faded out, so scrolling to
 * the top (or back to the saved place) is never seen on the page that is leaving.
 */
export function PageStage({ entry, back, loaded, children }: { entry: string; back: boolean; loaded: boolean; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  // Filters change the history entry without leaving the page.
  const current = useRef(entry);

  useLayoutEffect(() => {
    const el = root.current;
    const first = loaded && !opened;
    opened = true;
    const saved = back ? positions.get(entry) : undefined;
    let stop: () => void = () => undefined;

    if (saved === undefined) {
      if (!first) jumpTo(0);
    } else {
      jumpTo(saved);
      // The list may still be loading: keep trying until the page is tall enough, or the reader takes over.
      if (el && saved > 0 && typeof ResizeObserver !== 'undefined') {
        const resize = new ResizeObserver(() => {
          jumpTo(saved);
          if (Math.abs(window.scrollY - saved) < 2) stop();
        });
        const takeOver = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
        const timer = window.setTimeout(() => stop(), 2500);
        stop = () => {
          resize.disconnect();
          window.clearTimeout(timer);
          takeOver.forEach((name) => window.removeEventListener(name, stop));
        };
        takeOver.forEach((name) => window.addEventListener(name, stop, { passive: true }));
        if (Math.abs(window.scrollY - saved) >= 2) resize.observe(el); else stop();
      }
    }

    // The link that was used has gone with the old page. Without this, keyboard users restart from the top bar.
    if (!first && (!document.activeElement || document.activeElement === document.body)) {
      document.getElementById('main-content')?.focus({ preventScroll: true });
    }

    // Noted once the page has come to rest, or at the moment something is pressed. Asking on every
    // step of a scroll would make scrolling slower.
    let rest = 0;
    const note = () => {
      if (!rest) return;
      window.clearTimeout(rest);
      rest = 0;
      positions.set(current.current, window.scrollY);
    };
    const remember = () => {
      window.clearTimeout(rest);
      rest = window.setTimeout(note, 80);
    };
    const pressed = ['pointerdown', 'click', 'keydown', 'popstate'];
    window.addEventListener('scroll', remember, { passive: true });
    pressed.forEach((name) => window.addEventListener(name, note, { capture: true, passive: true }));
    return () => {
      stop();
      window.clearTimeout(rest);
      window.removeEventListener('scroll', remember);
      pressed.forEach((name) => window.removeEventListener(name, note, { capture: true }));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => { current.current = entry; }, [entry]);
  useLayoutEffect(() => (root.current ? runEntrance(root.current) : undefined), []);

  return <div ref={root}><VisitProvider>{children}</VisitProvider></div>;
}
