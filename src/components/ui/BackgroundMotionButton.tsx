import { useReducedMotion } from 'framer-motion';
import { Waves } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { tr } from '../../lib/i18n';
import { cn } from '../../lib/utils';

/** Pauses or resumes the moving page background. Stays off when the device asks for reduced motion. `row` spells the label out in full. */
export function BackgroundMotionButton({ className, row = false }: { className?: string; row?: boolean }) {
  const { backgroundMotion, toggleBackgroundMotion } = useApp();
  const reduced = useReducedMotion();
  const on = backgroundMotion && !reduced;
  const label = on ? tr('Background motion on') : tr('Background motion off');
  const title = reduced
    ? tr('Background motion is off because your device asks for less motion')
    : label;
  return (
    <button
      type="button" onClick={toggleBackgroundMotion} disabled={Boolean(reduced)}
      aria-label={label} title={title}
      className={cn('focus-ring relative inline-flex h-10 min-w-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl text-xs font-medium transition disabled:cursor-not-allowed', className)}
    >
      <span className="relative flex">
        <Waves className="h-[18px] w-[18px]" aria-hidden="true" />
        {!on && <span className="absolute left-1/2 top-1/2 h-[1.6px] w-[22px] -translate-x-1/2 -translate-y-1/2 -rotate-45 rounded-full bg-current" aria-hidden="true" />}
      </span>
      {row
        ? <span>{label}</span>
        : <span className="hidden xl:inline">{on ? tr('Motion on') : tr('Motion off')}</span>}
    </button>
  );
}
