import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { AppProvider } from './context/AppContext';
import { initializeMockDb } from './services/mockDb';
import './index.css';

const root = createRoot(document.getElementById('root')!);

function start() {
  root.render(<main role="status" className="mx-auto max-w-lg p-8">Loading SAHI LMS…</main>);
  void initializeMockDb().then(() => {
    root.render(
      <StrictMode>
        <AppProvider><App /></AppProvider>
      </StrictMode>,
    );
  }).catch((error: unknown) => {
    root.render(
      <main className="mx-auto max-w-lg space-y-3 p-8">
        <h1 className="text-xl font-bold">Couldn’t load SAHI LMS</h1>
        <p role="alert">{error instanceof Error ? error.message : 'The demo workspace could not be initialized.'}</p>
        <button type="button" onClick={start} className="focus-ring rounded-lg bg-brand-700 px-4 py-2 text-white">Retry</button>
      </main>,
    );
  });
}

start();
