import { useRef, type KeyboardEvent } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';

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
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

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
        'no-scrollbar flex max-w-full overflow-x-auto',
        variant === 'pill'
          ? 'gap-1 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-card dark:border-slate-800 dark:bg-slate-900/80'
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
              'focus-ring relative inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-semibold transition-all',
              size === 'sm' ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-[13px]',
              variant === 'pill'
                ? cn('rounded-xl', selected ? 'bg-gradient-to-r from-brand-600 to-brand-500 text-white shadow-indigo' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white')
                : cn('-mb-px rounded-t-lg border-b-2', selected ? 'border-brand-600 text-brand-700 dark:border-brand-400 dark:text-brand-300' : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-800 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-slate-200'),
            )}
          >
            {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
            {tab.label}
            {typeof tab.count === 'number' && (
              <span className={cn(
                'inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none',
                variant === 'pill' && selected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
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
