import { useId, useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';
import { EASE, TIME, animateEl } from '../../lib/motion';
import { tr, useLanguage } from '../../lib/tr';

export interface TabItem {
  id: string;
  label: string;
  icon?: LucideIcon;
  count?: number;
}

export interface TabsProps {
  tabs: TabItem[];
  active: string;
  onChange: (id: string) => void;
  variant?: 'pill' | 'underline';
  className?: string;
  ariaLabel?: string;
  size?: 'sm' | 'md';
}

/** Keyboard-accessible tab strip (arrow keys move focus, Enter/Space activates). */
export function Tabs({ tabs, active, onChange, variant = 'underline', className, ariaLabel = 'Tabs', size = 'md' }: TabsProps) {
  useLanguage();
  const indicatorId = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  // The new panel arrives from the side its tab sits on.
  const order = tabs.findIndex((tab) => tab.id === active);
  const previous = useRef(order);
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = order;
    if (from === order || from < 0 || order < 0) return;
    const panel = document.getElementById(`panel-${active}`);
    if (panel) animateEl(panel, [{ opacity: 0, transform: `translateX(${order > from ? 14 : -14}px)` }, { opacity: 1, transform: 'none' }], TIME.panel);
  }, [order, active]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else return;
    event.preventDefault();
    refs.current[next]?.focus();
    onChange(tabs[next].id);
  };

  return (
    <div
      role="tablist" aria-label={ariaLabel}
      className={cn(
        'no-scrollbar isolate flex max-w-full overflow-x-auto',
        variant === 'pill'
          ? 'gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-950'
          : 'gap-1 border-b border-slate-200 dark:border-slate-800',
        className,
      )}
    >
      {tabs.map((tab, index) => {
        const selected = tab.id === active;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            ref={(el) => { refs.current[index] = el; }}
            type="button" role="tab" id={`tab-${tab.id}`}
            aria-selected={selected} aria-controls={`panel-${tab.id}`} tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={cn(
              'focus-ring relative inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-medium transition-colors',
              size === 'sm' ? 'px-3 py-2 text-xs' : 'px-4 py-2 text-sm',
              variant === 'pill'
                ? cn('rounded-lg', selected ? 'text-ink' : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white')
                : cn('-mb-px rounded-t-lg border-b-2', selected ? 'border-transparent text-brand-700 dark:text-brand-300' : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-800 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-slate-200'),
            )}
          >
            {selected && (
              <motion.span
                layoutId={indicatorId} aria-hidden="true" transition={{ duration: 0.22, ease: EASE }}
                className={variant === 'pill' ? 'absolute inset-0 -z-10 rounded-lg bg-white shadow-card dark:bg-slate-800' : 'absolute inset-x-1 -bottom-0.5 h-0.5 bg-brand-600 dark:bg-brand-300'}
              />
            )}
            {Icon && <Icon className="relative h-4 w-4 shrink-0" aria-hidden="true" />}
            <span className="relative">{tr(tab.label)}</span>
            {typeof tab.count === 'number' && (
              <span className={cn(
                'relative inline-flex min-w-[20px] items-center justify-center rounded-md px-1.5 py-1 text-xs font-medium leading-none tabular-nums',
                variant === 'pill' && selected ? 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-100' : 'bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
              )}>
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
