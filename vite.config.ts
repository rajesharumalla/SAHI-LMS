import { Buffer } from 'node:buffer';
import { copyFileSync } from 'node:fs';
import process from 'node:process';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

function isBrowserKey(key: string) {
  if (/^sb_publishable_[\w-]+$/.test(key)) return true;
  try {
    const parts = key.split('.');
    if (parts.length !== 3) return false;
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')).role === 'anon';
  } catch {
    return false;
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  const url = env.VITE_SUPABASE_URL?.trim();
  const key = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (key && !isBrowserKey(key)) {
    throw new Error('VITE_SUPABASE_ANON_KEY must be a Supabase publishable key or legacy anon key.');
  }
  if (Boolean(url) !== Boolean(key)) {
    throw new Error('Set both VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to use Supabase.');
  }

  return {
    plugins: [react(), {
      // An unknown address gets the same app with a real 404 status, so it shows the not-found page.
      name: 'not-found-page',
      apply: 'build',
      writeBundle(options) { copyFileSync(`${options.dir}/index.html`, `${options.dir}/404.html`); },
    }],
    build: {
      rollupOptions: {
        output: {
          experimentalMinChunkSize: 15_000,
          manualChunks(id) {
            if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react-runtime';
            // One small file of icons instead of a request for each.
            if (id.includes('/node_modules/lucide-react/')) return 'icons';
          },
        },
      },
    },
    server: {
      port: 5173,
      open: false,
    },
  };
});
