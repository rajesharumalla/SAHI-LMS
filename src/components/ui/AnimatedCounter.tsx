import { useLayoutEffect, useRef } from 'react';
import { cn } from '../../lib/utils';
import { TIME, ms, prefersReducedMotion, whenOnScreen } from '../../lib/motion';
import { useFirstDraw } from '../../hooks/useVisit';

/** The only number in a short text such as "₹9.04L", "93%" or "1,250"; null for anything else. */
function readNumber(text: string) {
  const found = text.match(/^(\D*)(\d[\d,]*)(\.\d+)?(\D*)$/);
  if (!found) return null;
  const digits = found[3] ? found[3].length - 1 : 0;
  const value = Number(`${found[2].replace(/,/g, '')}${found[3] ?? ''}`);
  const format = new Intl.NumberFormat('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: found[2].includes(',') });
  return { value, show: (v: number) => `${found[1]}${format.format(v)}${found[4]}` };
}

/**
 * A key figure that counts up to its real value once per page visit. The real text is always in the
 * page, so screen readers, copying and the layout never see the numbers in between.
 */
export function CountUp({ text, className }: { text: string | number; className?: string }) {
  const finalText = String(text);
  const real = useRef<HTMLSpanElement>(null);
  const running = useRef<HTMLSpanElement>(null);
  const counted = useRef(false);
  const firstDraw = useFirstDraw();

  useLayoutEffect(() => {
    const number = readNumber(finalText);
    // Pages show 0 while they load; wait for the figure itself.
    if (counted.current || !number || number.value === 0 || !real.current || !running.current || prefersReducedMotion()) return;
    const shown = real.current;
    const overlay = running.current;
    let frame = 0;
    let timer = 0;
    let done = false;
    const finish = () => {
      done = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.removeEventListener('beforeprint', finish);
      shown.style.opacity = '';
      overlay.textContent = '';
    };
    const stop = whenOnScreen(shown, () => {
      counted.current = true;
      if (!firstDraw(`figure ${finalText}`)) { done = true; return; }
      const start = performance.now();
      const step = (now: number) => {
        const p = Math.max(0, Math.min(1, (now - start) / ms(TIME.draw)));
        if (p >= 1) { finish(); return; }
        overlay.textContent = number.show(number.value * (1 - (1 - p) ** 3));
        frame = requestAnimationFrame(step);
      };
      shown.style.opacity = '0';
      step(start);
      // Frames stop in a background tab; the figure must not.
      timer = window.setTimeout(finish, ms(TIME.draw) + 150);
      window.addEventListener('beforeprint', finish);
    });
    return () => {
      stop();
      if (!done) { finish(); counted.current = false; }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finalText]);

  return (
    <span className={cn('relative inline-block max-w-full tabular-nums', className)}>
      <span ref={real}>{finalText}</span>
      <span ref={running} aria-hidden="true" className="absolute inset-0" />
    </span>
  );
}

export interface AnimatedCounterProps {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  className?: string;
  formatter?: (value: number) => string;
}

/** `CountUp` for callers that hold a plain number. */
export function AnimatedCounter({ value, prefix = '', suffix = '', decimals = 0, className, formatter }: AnimatedCounterProps) {
  const text = formatter
    ? formatter(value)
    : `${prefix}${new Intl.NumberFormat('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value)}${suffix}`;
  return <CountUp text={text} className={className} />;
}
