import { useId, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../lib/utils';

export interface ProgressRingProps {
  /** 0 – 100 */
  value: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  colorEnd?: string;
  trackClassName?: string;
  children?: ReactNode;
  className?: string;
  label?: string;
  delay?: number;
}

/** Animated circular progress indicator with optional centred content. */
export function ProgressRing({
  value, size = 148, strokeWidth = 13, color = '#10b981', colorEnd, trackClassName, children, className, label, delay = 0.1,
}: ProgressRingProps) {
  const gradientId = useId().replace(/:/g, '');
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  return (
    <div
      className={cn('relative inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label ?? `${Math.round(clamped)}% complete`}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={colorEnd ?? color} stopOpacity={colorEnd ? 0.72 : 1} />
            <stop offset="100%" stopColor={color} />
          </linearGradient>
        </defs>
        <circle
          cx={center} cy={center} r={radius} fill="none" strokeWidth={strokeWidth}
          className={cn('stroke-slate-100 dark:stroke-slate-800', trackClassName)}
        />
        <motion.circle
          cx={center} cy={center} r={radius} fill="none" strokeWidth={strokeWidth}
          stroke={`url(#${gradientId})`} strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - clamped / 100) }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1], delay }}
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
export function ProgressBar({ value, className, barClassName = 'bg-gradient-to-r from-brand-500 to-saffron-500', height = 'sm', label, delay = 0.1 }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const heights = { xs: 'h-1', sm: 'h-2', md: 'h-3' };
  return (
    <div
      className={cn('w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800', heights[height], className)}
      role="progressbar" aria-valuenow={Math.round(clamped)} aria-valuemin={0} aria-valuemax={100}
      aria-label={label ?? 'Progress'}
    >
      <motion.div
        className={cn('h-full rounded-full', barClassName)}
        initial={{ width: 0 }}
        animate={{ width: `${clamped}%` }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay }}
      />
    </div>
  );
}
