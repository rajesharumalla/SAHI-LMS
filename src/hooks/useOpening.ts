import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { runOpening } from '../lib/motion';

/** Opens a public page at its top and plays its opening once, when the page is first shown. */
export function useOpening<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const { hash } = useLocation();
  const arrival = useNavigationType();
  useLayoutEffect(() => {
    // Back, forward and reload keep the browser's own place on the page.
    if (arrival !== 'POP' && !hash) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    return ref.current ? runOpening(ref.current) : undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return ref;
}
