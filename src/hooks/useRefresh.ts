import { useLayoutEffect, useRef } from 'react';
import { TIME, animateEl } from '../lib/motion';
import { isQuietUpdate } from '../services/liveData';

/**
 * Softens a list or panel whose content was just replaced, for example by a filter. Give it a text
 * that changes only when the content does. The whole list moves as one, never row by row.
 */
export function useRefresh<T extends HTMLElement>(signature: string) {
  const ref = useRef<T>(null);
  const last = useRef(signature);
  useLayoutEffect(() => {
    if (last.current === signature) return;
    last.current = signature;
    if (ref.current && !isQuietUpdate()) animateEl(ref.current, [{ opacity: 0.3 }, { opacity: 1 }], TIME.panel);
  }, [signature]);
  return ref;
}
