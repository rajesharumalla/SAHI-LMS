import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { EASE_CSS, EASE_OUT, TIME, animateEl, ms, prefersReducedMotion } from '../../lib/motion';

/**
 * Fades the old page out, then the new one in; its panels do the gliding. It always lands on the newest address however
 * fast the visitor clicks, and a page is never hidden by a style that has to be removed later.
 */
export function PageSwitch({ path, children }: { path: string; children: ReactNode }) {
  const [shown, setShown] = useState(path);
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef(path);
  latest.current = path;
  const timer = useRef(0);
  const leaving = useRef<Animation | null>(null);
  const arrivedFrom = useRef<string | null>(null);
  const page = useRef(children);
  if (path === shown) page.current = children;

  useLayoutEffect(() => {
    if (path === shown) {
      // Came straight back before the old page had gone.
      window.clearTimeout(timer.current);
      timer.current = 0;
      leaving.current?.cancel();
      leaving.current = null;
      return;
    }
    if (timer.current) return;
    const go = () => {
      timer.current = 0;
      leaving.current = null;
      arrivedFrom.current = shown;
      setShown(latest.current);
    };
    if (prefersReducedMotion() || !box.current?.animate) { go(); return; }
    leaving.current = box.current.animate(
      [{ opacity: 1 }, { opacity: 0 }],
      { duration: ms(TIME.exit), easing: `cubic-bezier(${EASE_OUT.join(',')})`, fill: 'forwards' },
    );
    timer.current = window.setTimeout(go, ms(TIME.exit));
  }, [path, shown]);

  useEffect(() => () => { window.clearTimeout(timer.current); timer.current = 0; }, []);

  useLayoutEffect(() => {
    const from = arrivedFrom.current;
    arrivedFrom.current = null;
    if (from === null || from === shown || !box.current) return;
    animateEl(box.current, [{ opacity: 0 }, { opacity: 1 }], TIME.page, 0, EASE_CSS);
  }, [shown]);

  return <div key={shown} ref={box}>{page.current}</div>;
}
