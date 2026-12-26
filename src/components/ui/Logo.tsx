import type { CSSProperties } from 'react';
import { cn } from '../../lib/utils';
import { LMS_PATH, SAHI_PATH, TAGLINE } from '../../lib/logoArt';

type Part = 'cap' | 'middle' | 'base' | 'tassel';

/** One piece of the symbol, for places that build it piece by piece. */
export function LogoPart({ part }: { part: Part }) {
  if (part === 'cap') return <path d="M100 26L176 64L100 102L24 64Z" fill="var(--logo-cap)" stroke="var(--logo-cap)" strokeWidth="12" strokeLinejoin="round" />;
  if (part === 'tassel') {
    return (
      <>
        <path d="M178 66V96" fill="none" stroke="var(--logo-ink)" strokeWidth="6" strokeLinecap="round" />
        <circle cx="178" cy="102" r="8" fill="var(--logo-ink)" />
      </>
    );
  }
  return (
    <path
      d={part === 'middle' ? 'M26 100L100 137L174 100' : 'M26 136L100 173L174 136'}
      fill="none" stroke={part === 'middle' ? 'var(--logo-middle)' : 'var(--logo-base)'} strokeWidth="17" strokeLinecap="round" strokeLinejoin="round"
    />
  );
}

function Symbol() {
  return <><LogoPart part="cap" /><LogoPart part="middle" /><LogoPart part="base" /><LogoPart part="tassel" /></>;
}

/** The symbol alone, for narrow places. Set its size with a class. */
export function LogoMark({ className }: { className?: string }) {
  return <svg viewBox="13 12 178 178" className={cn('shrink-0', className)} aria-hidden="true"><Symbol /></svg>;
}

/** Symbol and name as one drawing, without any text for screen readers. */
export function LogoArt({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="18 20 673 162" className={cn('block shrink-0', className)} style={style} aria-hidden="true">
      <Symbol />
      <path d={SAHI_PATH} transform="translate(229.1 111.6) scale(.1)" fill="var(--logo-ink)" />
      <path d={LMS_PATH} transform="translate(486.6 111.6) scale(.1)" fill="var(--logo-lms)" />
    </svg>
  );
}

/**
 * The SAHI LMS logo. `--u` is the size of one unit of the artwork, so the symbol, the name and the
 * tagline always keep their proportions. The tagline needs the larger size to stay readable, so on
 * phones it is left out unless `tagline` is "always".
 */
export function Logo({ className, tagline = false }: { className?: string; tagline?: boolean | 'always' }) {
  return (
    <span
      className={cn('relative inline-block shrink-0 align-middle', tagline === 'always' ? '[--u:0.34px]' : tagline ? '[--u:0.24px] max-[359px]:[--u:0.2px] sm:[--u:0.34px]' : '[--u:0.26px]', className)}
      style={{ width: 'calc(var(--u) * 673)', height: 'calc(var(--u) * 162)' }}
    >
      <LogoArt className="h-full w-full" />
      <span className="sr-only">SAHI LMS{tagline ? `, ${TAGLINE}` : ''}</span>
      {tagline && (
        <span
          aria-hidden="true"
          className={cn('absolute whitespace-nowrap font-medium leading-none text-[color:var(--logo-tagline)]', tagline !== 'always' && 'hidden sm:block')}
          style={{ left: 'calc(var(--u) * 215)', top: 'calc(var(--u) * 121)', fontSize: 'calc(var(--u) * 34)' }}
        >
          {TAGLINE}
        </span>
      )}
    </span>
  );
}

/** Subtle tricolour underline used on auth / landing surfaces. */
export function TricolourBar({ className }: { className?: string }) {
  return (
    <span className={cn('flex h-1 w-20 overflow-hidden rounded-full', className)} aria-hidden="true">
      <span className="flex-1 bg-saffron-500" />
      <span className="flex-1 bg-slate-200 dark:bg-white" />
      <span className="flex-1 bg-emerald-500" />
    </span>
  );
}
