import { cn } from '../../lib/utils';

/** Shimmering placeholder block. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('relative block overflow-hidden rounded-lg bg-slate-200/80 dark:bg-slate-800', className)}
    >
      <span className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/50 to-transparent dark:via-white/10" />
    </span>
  );
}
