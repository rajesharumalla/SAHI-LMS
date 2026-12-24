import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { AppProvider } from './context/AppContext';
import { loadLanguage } from './lib/i18n';
import { initializeMockDb } from './services/mockDb';
import './index.css';

const root = createRoot(document.getElementById('root')!);

function readSavedLanguage() {
  try {
    return localStorage.getItem('sahilms_lang') === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

function start() {
  root.render(<main role="status" className="mx-auto max-w-lg p-8">Loading SAHI LMS…</main>);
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
        <h1 className="text-xl font-semibold">Couldn’t load SAHI LMS</h1>
        <p role="alert">{error instanceof Error ? error.message : 'The demo workspace could not be initialized.'}</p>
        <button type="button" onClick={start} className="focus-ring rounded-lg bg-brand-700 px-4 py-2 text-slate-800 dark:text-white">Retry</button>
      </main>,
    );
  });
}

start();
