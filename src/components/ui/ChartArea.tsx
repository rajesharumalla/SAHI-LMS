import { useLayoutEffect, useRef, type ComponentProps } from 'react';
import { ResponsiveContainer } from 'recharts';
import { TIME, animateEl, prefersReducedMotion, whenOnScreen } from '../../lib/motion';
import { useFirstDraw } from '../../hooks/useVisit';

const MARKS = '.recharts-bar-rectangle path, .recharts-pie-sector, .recharts-area-curve, .recharts-line-curve, .recharts-radar-polygon';

function draw(box: Element) {
  const svg = box.querySelector<SVGSVGElement>('svg.recharts-surface');
  if (!svg) return;
  const pivot = (el: SVGElement, x: number, y: number) => { el.style.transformBox = 'view-box'; el.style.transformOrigin = `${x}px ${y}px`; };

  // Bars grow from the axis they stand on.
  const bars = Array.from(svg.querySelectorAll<SVGGraphicsElement>('.recharts-bar-rectangle path')).map((el) => ({ el, r: el.getBBox() })).filter((b) => b.r.width && b.r.height);
  const left = Math.min(...bars.map((b) => b.r.x));
  const base = Math.max(...bars.map((b) => b.r.y + b.r.height));
  const sideways = bars.length > 1 && bars.every((b) => Math.abs(b.r.x - left) < 1);
  const spots = Array.from(new Set(bars.map((b) => Math.round(sideways ? b.r.y : b.r.x)))).sort((a, b) => a - b);
  bars.forEach(({ el, r }) => {
    pivot(el, left, base);
    const place = spots.indexOf(Math.round(sideways ? r.y : r.x)) / Math.max(1, spots.length - 1);
    animateEl(el, [{ transform: sideways ? 'scaleX(0)' : 'scaleY(0)' }, { transform: 'none' }], TIME.draw - 0.1, 0.1 + place * 0.18);
  });

  // Lines are drawn along their length and the tint under them follows.
  svg.querySelectorAll<SVGPathElement>('.recharts-area-curve, .recharts-line-curve').forEach((el) => {
    const length = el.getTotalLength();
    animateEl(el, [{ strokeDasharray: `${length} ${length}`, strokeDashoffset: length }, { strokeDasharray: `${length} ${length}`, strokeDashoffset: 0 }], TIME.draw + 0.1, 0.1, 'cubic-bezier(0.4,0,0.3,1)');
  });
  svg.querySelectorAll('.recharts-area-area, .recharts-area-dots, .recharts-line-dots, .recharts-radar-dots, .recharts-label-list').forEach((el) => {
    animateEl(el, [{ opacity: 0 }, { opacity: 1 }], 0.35, 0.4);
  });

  const { width, height } = svg.getBoundingClientRect();
  svg.querySelectorAll<SVGGraphicsElement>('.recharts-pie').forEach((pie) => {
    const r = pie.getBBox();
    pie.querySelectorAll<SVGElement>('.recharts-pie-sector').forEach((el, i) => {
      pivot(el, r.x + r.width / 2, r.y + r.height / 2);
      animateEl(el, [{ opacity: 0, transform: 'scale(0.96)' }, { opacity: 1, transform: 'none' }], TIME.draw - 0.15, 0.08 + Math.min(i, 5) * 0.06);
    });
  });
  svg.querySelectorAll<SVGElement>('.recharts-radar-polygon').forEach((el) => {
    pivot(el, width / 2, height / 2);
    animateEl(el, [{ opacity: 0, transform: 'scale(0.94)' }, { opacity: 1, transform: 'none' }], TIME.draw, 0.1);
  });
}

/**
 * ResponsiveContainer whose chart draws in once per page visit, when it is first on screen. Later
 * changes such as a filter or a hidden series show at once.
 */
export function ChartArea({ name, ...rest }: ComponentProps<typeof ResponsiveContainer> & { name: string }) {
  const box = useRef<HTMLDivElement>(null);
  const firstDraw = useFirstDraw();

  useLayoutEffect(() => {
    const el = box.current;
    if (!el || prefersReducedMotion() || typeof MutationObserver === 'undefined') return;
    let stop = () => undefined as void;
    const ready = () => {
      if (!el.querySelector(MARKS)) return;
      observer.disconnect();
      stop = whenOnScreen(el, () => { if (firstDraw(`chart ${name}`)) draw(el); }, 40);
    };
    // The chart measures itself first, so its marks arrive a moment after this mounts.
    const observer = new MutationObserver(ready);
    observer.observe(el, { childList: true, subtree: true });
    ready();
    return () => { observer.disconnect(); stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={box} className="h-full w-full"><ResponsiveContainer {...rest} /></div>;
}
