import { useLayoutEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { cn } from '../../lib/utils';
import { tr, useLanguage } from '../../lib/tr';
import { TIME, animateEl, whenOnScreen } from '../../lib/motion';
import { useFirstDraw } from '../../hooks/useVisit';

/** Fills a bar or ring from empty the first time it is seen on a page, then moves from value to value. */
function useFill(ref: RefObject<Element>, name: string, value: number, frame: (value: number) => Keyframe, delay: number) {
  const shown = useRef<number | null>(null);
  const firstDraw = useFirstDraw();
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || shown.current === value) return;
    return whenOnScreen(el, () => {
      const from = shown.current;
      shown.current = value;
      if (from !== null) animateEl(el, [frame(from), frame(value)], TIME.panel);
      else if (value > 0 && firstDraw(name)) animateEl(el, [frame(0), frame(value)], TIME.draw, delay);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
}

/** The coloured part of a progress track. The track must clip it (`overflow-hidden`). */
export function Fill({ value, className, style, delay = 0.12 }: { value: number; className?: string; style?: CSSProperties; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const clamped = Math.max(0, Math.min(100, value || 0));
  const frame = (v: number) => ({ transform: `translateX(${v - 100}%)` });
  useFill(ref, `fill ${clamped}`, clamped, frame, delay);
  return <span ref={ref} aria-hidden="true" className={cn('block h-full w-full rounded-full', className)} style={{ ...style, ...frame(clamped) }} />;
}

export interface ProgressRingProps {
  /** 0 – 100 */
  value: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackClassName?: string;
  children?: ReactNode;
  className?: string;
  label?: string;
  delay?: number;
}

/** Animated circular progress indicator with optional centred content. */
export function ProgressRing({
  value, size = 148, strokeWidth = 13, color = 'var(--chart-emerald)', trackClassName, children, className, label, delay = 0.1,
}: ProgressRingProps) {
  useLanguage();
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  const arc = useRef<SVGCircleElement>(null);
  const frame = (v: number) => ({ strokeDashoffset: circumference * (1 - v / 100) });
  useFill(arc, `ring ${label ?? clamped}`, clamped, frame, delay);

  return (
    <div
      className={cn('relative inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label ?? tr('{0}% complete', Math.round(clamped))}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={center} cy={center} r={radius} fill="none" strokeWidth={strokeWidth}
          className={cn('stroke-slate-200 dark:stroke-slate-800', trackClassName)}
        />
        <circle ref={arc}
          cx={center} cy={center} r={radius} fill="none" strokeWidth={strokeWidth}
          stroke={color} strokeLinecap="round"
          strokeDasharray={circumference}
          style={frame(clamped)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

export interface ProgressBarProps {
  value: number;
  className?: string;
  barClassName?: string;
  height?: 'xs' | 'sm' | 'md';
  label?: string;
  delay?: number;
}

/** Animated horizontal progress bar with progressbar semantics. */
export function ProgressBar({ value, className, barClassName = 'bg-brand-500 dark:bg-brand-400', height = 'sm', label, delay = 0.1 }: ProgressBarProps) {
  useLanguage();
  const clamped = Math.max(0, Math.min(100, value));
  const heights = { xs: 'h-1', sm: 'h-1.5', md: 'h-2' };
  return (
    <div
      className={cn('w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800', heights[height], className)}
      role="progressbar" aria-valuenow={Math.round(clamped)} aria-valuemin={0} aria-valuemax={100}
      aria-label={label ?? tr('Progress')}
    >
      <Fill value={value} className={barClassName} delay={delay} />
    </div>
  );
}
