import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';

/** Quiet text link that leads from a panel to its full page. */
export function MoreLink({ to, children, className }: { to: string; children: ReactNode; className?: string }) {
  return (
    <Link to={to} className={cn('focus-ring group/more -mx-1.5 inline-flex min-h-[28px] items-center gap-0.5 whitespace-nowrap rounded-lg px-1.5 text-sm font-medium text-brand-600 transition-colors hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-100', className)}>
      {children}
      <ChevronRight className="h-4 w-4 transition-transform duration-150 group-hover/more:translate-x-0.5 motion-reduce:transform-none" aria-hidden="true" />
    </Link>
  );
}
