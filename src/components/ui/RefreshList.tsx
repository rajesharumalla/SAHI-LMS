import type { ReactNode } from 'react';
import { useRefresh } from '../../hooks/useRefresh';

/** A list or grid that fades softly when a filter or search replaces what it holds. */
export function RefreshList({ items, as: Tag = 'div', className, children }: { items: Array<{ id: string }>; as?: 'div' | 'ul'; className?: string; children: ReactNode }) {
  const ref = useRefresh<HTMLDivElement & HTMLUListElement>(items.map((item) => item.id).join());
  return <Tag ref={ref} className={className}>{children}</Tag>;
}
