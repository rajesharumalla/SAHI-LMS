import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import App from './App';
import { Logo } from './components/ui/Logo';
import { AppProvider } from './context/AppContext';
import { loadLanguage } from './lib/i18n';
import { initializeMockDb } from './services/mockDb';
import './index.css';

// Reduced motion means the finished state straight away, everywhere.
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const applyCalm = () => { MotionGlobalConfig.skipAnimations = calm.matches; };
applyCalm();
calm.addEventListener('change', applyCalm);

const root = createRoot(document.getElementById('root')!);

function readSavedLanguage() {
  try {
    return localStorage.getItem('sahilms_lang') === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

function start() {
  root.render(<main role="status" className="flex min-h-svh flex-col items-center justify-center gap-4 p-8">
      <Logo tagline="always" /><p className="text-sm text-slate-600 dark:text-slate-300">Loading…</p>
    </main>);
  const savedLanguage = readSavedLanguage();
  void Promise.all([initializeMockDb(), loadLanguage(savedLanguage).catch(() => undefined)]).then(() => {
    root.render(
      <StrictMode>
        <AppProvider><App /></AppProvider>
      </StrictMode>,
    );
  }).catch((error: unknown) => {
    root.render(
      <main className="mx-auto max-w-lg space-y-3 p-8">
        <Logo tagline="always" />
        <h1 className="pt-3 text-xl font-semibold">Couldn’t load SAHI LMS</h1>
        <p role="alert">{error instanceof Error ? error.message : 'The demo workspace could not be initialized.'}</p>
        <button type="button" onClick={start} className="focus-ring rounded-lg bg-brand-700 px-4 py-2 text-white">Retry</button>
      </main>,
    );
  });
}

start();
