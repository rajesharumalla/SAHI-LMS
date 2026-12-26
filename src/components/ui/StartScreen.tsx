import { Logo } from './Logo';

/** Shown for the moment it takes a page to arrive. */
export function StartScreen() {
  return (
    <main role="status" className="flex min-h-svh flex-col items-center justify-center gap-4 p-8">
      <Logo tagline="always" /><p className="text-sm text-slate-600 dark:text-slate-300">Loading…</p>
    </main>
  );
}
