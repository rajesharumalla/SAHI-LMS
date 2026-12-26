import { createContext, useContext, useState, type ReactNode } from 'react';

type Visit = Map<string, number>;
const VisitContext = createContext<Visit | null>(null);

/** Remembers what has already been drawn on this page, so returning to a tab or filter does not replay it. */
export function VisitProvider({ children }: { children: ReactNode }) {
  const [visit] = useState<Visit>(() => new Map());
  return <VisitContext.Provider value={visit}>{children}</VisitContext.Provider>;
}

/** Returns a function that is true the first time a name is drawn on this page visit. */
export function useFirstDraw(): (name: string) => boolean {
  const visit = useContext(VisitContext);
  return (name) => {
    if (!visit) return true;
    const now = performance.now();
    const at = visit.get(name);
    // Items that arrive together may share a name; those all draw.
    if (at !== undefined && now - at > 600) return false;
    if (at === undefined) visit.set(name, now);
    return true;
  };
}
