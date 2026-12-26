import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { NavItem } from '../../lib/navigation';
import { EASE_CSS, EASE_OUT, SHIFT, TIME, animateEl, ms, prefersReducedMotion } from '../../lib/motion';

/** Opening something slides in from the right and going back slides from the left; menu pages follow the order of the menu. */
function offsetBetween(from: string, to: string, items: NavItem[]): { x: number; y: number } {
  const place = (path: string) => items.reduce((best, item, i) => (
    (path === item.to || path.startsWith(`${item.to}/`)) && item.to.length > (items[best]?.to.length ?? 0) ? i : best
  ), -1);
  const a = place(from);
  const b = place(to);
  if (a === b) return { x: to.length > from.length ? SHIFT.page : -SHIFT.page, y: 0 };
  return { x: 0, y: b > a ? SHIFT.page : -SHIFT.page };
}

/**
 * Fades the old page out, then moves the new one in. It always lands on the newest address however
 * fast the visitor clicks, and a page is never hidden by a style that has to be removed later.
 */
export function PageSwitch({ path, items, children }: { path: string; items: NavItem[]; children: ReactNode }) {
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
    const { x, y } = offsetBetween(shown, path, items);
    leaving.current = box.current.animate(
      [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translate(${-x / 2}px, ${-y / 2}px)` }],
      { duration: ms(TIME.exit), easing: `cubic-bezier(${EASE_OUT.join(',')})`, fill: 'forwards' },
    );
    timer.current = window.setTimeout(go, ms(TIME.exit));
  }, [path, shown, items]);

  useEffect(() => () => { window.clearTimeout(timer.current); timer.current = 0; }, []);

  useLayoutEffect(() => {
    const from = arrivedFrom.current;
    arrivedFrom.current = null;
    if (from === null || from === shown || !box.current) return;
    const { x, y } = offsetBetween(from, shown, items);
    animateEl(box.current, [{ opacity: 0, transform: `translate(${x}px, ${y}px)` }, { opacity: 1, transform: 'none' }], TIME.page, 0, EASE_CSS);
    // Only a new page moves in; the menu itself does not change during a visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  return <div key={shown} ref={box}>{page.current}</div>;
}
