import { useEffect, useRef, type RefObject } from 'react';

const openDialogs: HTMLElement[] = [];
const focusable = 'a[href], button, input:not([type="hidden"]), select, textarea, [tabindex]';
let previousOverflow = '';
let previousPadding = '';

function tabStops(panel: HTMLElement): HTMLElement[] {
  return Array.from(panel.querySelectorAll<HTMLElement>(focusable)).filter(
    (element) => element.tabIndex >= 0 && !element.matches(':disabled') && element.getClientRects().length > 0,
  );
}

export function useDialogFocus<T extends HTMLElement>(open: boolean, ref: RefObject<T>, onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const panel = ref.current;
    if (!open || !panel) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    if (openDialogs.length === 0) {
      previousOverflow = document.body.style.overflow;
      previousPadding = document.body.style.paddingRight;
      // Keep the page still when its scrollbar goes away.
      const bar = window.innerWidth - document.documentElement.clientWidth;
      if (bar > 0) document.body.style.paddingRight = `${bar}px`;
    }
    openDialogs.push(panel);
    document.body.style.overflow = 'hidden';

    const focusFrame = requestAnimationFrame(() => {
      const stops = tabStops(panel);
      const initial = stops.find((element) => element.hasAttribute('data-autofocus'))
        ?? stops.find((element) => element.matches('input:not([type="checkbox"]):not([type="radio"]), select, textarea'))
        ?? stops[0]
        ?? panel;
      initial.focus({ preventScroll: true });
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || openDialogs[openDialogs.length - 1] !== panel) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
      }
      if (event.key !== 'Tab') return;
      const stops = tabStops(panel);
      const active = document.activeElement as HTMLElement | null;
      const last = stops[stops.length - 1];
      const boundary = event.shiftKey ? stops[0] : last;
      if (!active || !stops.includes(active) || active === boundary) {
        event.preventDefault();
        (event.shiftKey ? last ?? panel : stops[0] ?? panel).focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(focusFrame);
      document.removeEventListener('keydown', onKeyDown);
      const index = openDialogs.indexOf(panel);
      const wasTop = index === openDialogs.length - 1;
      if (index >= 0) openDialogs.splice(index, 1);
      if (openDialogs.length === 0) {
        document.body.style.overflow = previousOverflow;
        document.body.style.paddingRight = previousPadding;
      }
      if (wasTop && previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [open, ref]);
}
