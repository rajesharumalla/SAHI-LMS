import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import App from './App';
import { Logo } from './components/ui/Logo';
import { StartScreen } from './components/ui/StartScreen';
import { AppProvider } from './context/AppContext';
import { loadLanguage } from './lib/i18n';
import { initializeMockDb } from './services/mockDb';
import './index.css';

// Reduced motion means the finished state straight away, everywhere.
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const applyCalm = () => { MotionGlobalConfig.skipAnimations = calm.matches; };
applyCalm();
calm.addEventListener('change', applyCalm);

// Fetch the page that was asked for while the records are read, not after them.
const portal = /^\/(admin|teacher|student)(\/|$)/.exec(window.location.pathname)?.[1];
if (window.location.pathname === '/login') void import('./pages/Login').catch(() => undefined);
else if (portal && hasSavedUser()) {
  void import('./components/layout/AppShell').catch(() => undefined);
  if (window.location.pathname.split('/').filter(Boolean).length === 1) {
    void ({ admin: () => import('./pages/admin/AdminDashboard'), teacher: () => import('./pages/teacher/Dashboard'), student: () => import('./pages/student/Dashboard') })[portal as 'admin']().catch(() => undefined);
  }
}

const root = createRoot(document.getElementById('root')!);

function readSavedLanguage() {
  try {
    return localStorage.getItem('sahilms_lang') === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

// After a new version is published, a page left open may ask for a file that no longer exists. Load the new version once.
window.addEventListener('vite:preloadError', (event) => {
  try {
    const last = Number(sessionStorage.getItem('sahilms_reloaded') ?? 0);
    if (Date.now() - last < 60_000) return;
    sessionStorage.setItem('sahilms_reloaded', String(Date.now()));
  } catch { return; }
  event.preventDefault();
  window.location.reload();
});

function hasSavedUser() {
  try {
    return Boolean(sessionStorage.getItem('sahilms_user') ?? localStorage.getItem('sahilms_user'));
  } catch {
    return false;
  }
}

function start() {
  const records = initializeMockDb();
  const language = loadLanguage(readSavedLanguage()).catch(() => undefined);
  const show = () => root.render(
    <StrictMode>
      <AppProvider><App /></AppProvider>
    </StrictMode>,
  );
  // The public pages need no records to show; signing in waits for them. A signed-in visitor's account is checked first.
  const early = ['/', '/login'].includes(window.location.pathname) && !hasSavedUser();
  if (!early) root.render(<StartScreen />);
  void (early ? language.then(show).then(() => records) : Promise.all([records, language]).then(show)).catch((error: unknown) => {
    root.render(
      <main className="mx-auto max-w-lg space-y-3 p-8">
        <Logo tagline="always" />
        <h1 className="pt-3 text-xl font-semibold">Couldn’t load SAHI LMS</h1>
        <p role="alert">{error instanceof Error ? error.message : 'SAHI LMS could not load its records.'}</p>
        <button type="button" onClick={start} className="focus-ring rounded-lg bg-brand-700 px-4 py-2 text-white">Retry</button>
      </main>,
    );
  });
}

start();
