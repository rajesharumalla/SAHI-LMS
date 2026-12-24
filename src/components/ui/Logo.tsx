import { cn } from '../../lib/utils';
import { tr, useLanguage } from '../../lib/tr';

/** SAHI LMS brand mark: graduation cap and book on a solid tile, with wordmark. */
export function Logo({
  className, showTagline = false, compact = false,
}: {
  className?: string;
  showTagline?: boolean;
  compact?: boolean;
}) {
  useLanguage();
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#4a88c7] text-white">
        <svg viewBox="0 0 40 40" className="h-8 w-8" fill="none" aria-hidden="true">
          <path d="M20 8 6 14.5 20 21l14-6.5L20 8Z" fill="white" />
          <path d="M11 19.5v7.2c0 3.2 4 5.8 9 5.8s9-2.6 9-5.8v-7.2l-9 4.2-9-4.2Z" fill="white" fillOpacity="0.9" />
          <path d="M33.5 16v8.5" stroke="white" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="33.5" cy="27" r="2" fill="white" />
          <path d="M12.5 27.5c2.5 1.2 4.8 1.2 7.5 0" stroke="#f19658" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </span>
      {!compact && (
        <span className="flex min-w-0 flex-col leading-none">
          <span className={cn('font-logo text-[22px] font-extrabold tracking-tight', 'text-slate-800 dark:text-white')}>{tr('SAHI')}{' '}<span className="text-saffron-600 dark:text-saffron-300">{tr('LMS')}</span>
          </span>
          {showTagline && (
            <span className={cn('mt-1 text-xs font-medium ', 'text-slate-600 dark:text-slate-300')}>{tr('Learn · Build · Grow')}</span>
          )}
        </span>
      )}
    </span>
  );
}

/** Subtle tricolour underline used on auth / landing surfaces. */
export function TricolourBar({ className }: { className?: string }) {
  return (
    <span className={cn('flex h-1 w-20 overflow-hidden rounded-full', className)} aria-hidden="true">
      <span className="flex-1 bg-saffron-500" />
      <span className="flex-1 bg-slate-200 dark:bg-white" />
      <span className="flex-1 bg-emerald-500" />
    </span>
  );
}
