import { type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../lib/utils';
import { tr, useLanguage } from '../../lib/tr';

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
        <motion.circle
          cx={center} cy={center} r={radius} fill="none" strokeWidth={strokeWidth}
          stroke={color} strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - clamped / 100) }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay }}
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
      <motion.div
        className={cn('h-full w-full origin-left rounded-full', barClassName)}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: clamped / 100 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay }}
      />
    </div>
  );
}
