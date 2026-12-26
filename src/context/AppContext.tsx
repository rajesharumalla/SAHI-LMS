import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { prefersReducedMotion } from '../lib/motion';
import type { AuthUser, Role } from '../types';
import { login as loginRequest, loginWithDemoAccount, restoreSession } from '../services/authService';
import { subscribeToChanges, subscribeToSaveProblems } from '../services/liveData';
import { initializeMockDb, isTemporary } from '../services/mockDb';
import { loadLanguage, setActiveLanguage, tr, translate, type Language } from '../lib/i18n';

export type Theme = 'light' | 'dark';
export type ToastVariant = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface AppContextValue {
  user: AuthUser | null;
  login: (role: Role, identifier: string, password: string, remember: boolean) => Promise<AuthUser>;
  loginDemo: (role: Role, remember: boolean) => Promise<AuthUser>;
  logout: () => void;
  /** Patch the signed-in user in place (e.g. after a password change clears `passwordIsDefault`). */
  refreshUser: (patch: Partial<AuthUser>) => void;
  theme: Theme;
  toggleTheme: () => void;
  backgroundMotion: boolean;
  toggleBackgroundMotion: () => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  toasts: ToastItem[];
  toast: (title: string, options?: { description?: string; variant?: ToastVariant }) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);
const USER_KEY = 'sahilms_user';
const THEME_KEY = 'sahilms_theme_v2';
const MOTION_KEY = 'sahilms_bg_motion';
const LANG_KEY = 'sahilms_lang';

function readStoredUser(): AuthUser | null {
  const saved = readUserFrom(() => sessionStorage) ?? readUserFrom(() => localStorage);
  return saved ? restoreSession(saved) : null;
}

function readUserFrom(storage: () => Storage): AuthUser | null {
  try {
    const raw = storage().getItem(USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthUser;
    if (parsed && parsed.role && parsed.name && (['admin', 'teacher', 'student'] as Role[]).includes(parsed.role)) return parsed;
  } catch {
    // ignore corrupted storage
  }
  return null;
}

/**
 * Each tab keeps its own signed-in account, so an admin and a student can be open side by side.
 * "Remember me" also saves the account for tabs opened later.
 */
function persistUser(user: AuthUser | null, remember: boolean, previous: AuthUser | null) {
  try {
    if (user && remember) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else if (isRemembered(user ?? previous)) localStorage.removeItem(USER_KEY);
  } catch { /* Browser storage can be unavailable. */ }
  try {
    if (user) sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    else sessionStorage.removeItem(USER_KEY);
  } catch { /* The active session stays in memory. */ }
}

function isRemembered(user: AuthUser | null): boolean {
  const saved = readUserFrom(() => localStorage);
  return Boolean(user && saved && saved.id === user.id && saved.role === user.role);
}

function readInitialMotion(): boolean {
  try { return localStorage.getItem(MOTION_KEY) !== 'off'; } catch { return true; }
}

function readInitialTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
  } catch {
    // ignore
  }
  return 'light';
}

function readInitialLanguage(): Language {
  try {
    const stored = localStorage.getItem(LANG_KEY);
    if (stored === 'hi' || stored === 'en') return stored;
  } catch {
    // ignore
  }
  return 'en';
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => readStoredUser());
  const userRef = useRef(user);
  userRef.current = user;
  const [theme, setTheme] = useState<Theme>(() => readInitialTheme());
  const [backgroundMotion, setBackgroundMotion] = useState<boolean>(() => readInitialMotion());
  const [language, setLanguageState] = useState<Language>(() => readInitialLanguage());
  setActiveLanguage(language);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef<Record<string, number>>({});

  // Apply the theme class to <html> so Tailwind's `dark:` variants work everywhere.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* ignore */ }
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.bgMotion = backgroundMotion ? 'on' : 'off';
    try { localStorage.setItem(MOTION_KEY, backgroundMotion ? 'on' : 'off'); } catch { /* ignore */ }
  }, [backgroundMotion]);

  useEffect(() => {
    document.documentElement.lang = language;
    try { localStorage.setItem(LANG_KEY, language); } catch { /* ignore */ }
  }, [language]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
    if (timers.current[id]) {
      window.clearTimeout(timers.current[id]);
      delete timers.current[id];
    }
  }, []);

  const toast = useCallback((title: string, options?: { description?: string; variant?: ToastVariant }) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const item: ToastItem = { id, title, description: options?.description, variant: options?.variant ?? 'success' };
    // The same problem reported by the page and by the save itself is shown once.
    setToasts((prev) => [...prev.filter((shown) => item.variant !== 'error' || !item.description || shown.description !== item.description).slice(-3), item]);
    timers.current[id] = window.setTimeout(() => dismissToast(id), 4500);
  }, [dismissToast]);

  useEffect(() => () => {
    Object.values(timers.current).forEach((id) => window.clearTimeout(id));
  }, []);

  const startSession = useCallback((authUser: AuthUser, remember: boolean) => {
    persistUser(authUser, remember, userRef.current);
    setUser(authUser);
    return authUser;
  }, []);

  const login = useCallback(async (role: Role, identifier: string, password: string, remember: boolean) =>
    startSession(await loginRequest(role, identifier, password), remember), [startSession]);

  const loginDemo = useCallback(async (role: Role, remember: boolean) =>
    startSession(await loginWithDemoAccount(role), remember), [startSession]);

  const logout = useCallback(() => {
    persistUser(null, false, userRef.current);
    setUser(null);
  }, []);

  const refreshUser = useCallback((patch: Partial<AuthUser>) => {
    const current = userRef.current;
    if (!current) return;
    const next = { ...current, ...patch };
    persistUser(next, isRemembered(current), current);
    setUser(next);
  }, []);

  useEffect(() => subscribeToSaveProblems((message) => {
    toast(tr('Not saved'), { description: tr(message), variant: 'error' });
  }), [toast]);
  useEffect(() => {
    void initializeMockDb().catch(() => undefined).then(() => { if (isTemporary()) toast(tr('Changes will not be kept'), { description: tr('This browser is blocking storage, so changes last only until you close this page.'), variant: 'info' }); });
  }, [toast]);

  // Follow changes the school makes to the signed-in account itself.
  useEffect(() => subscribeToChanges(() => {
    const current = userRef.current;
    if (!current) return;
    const next = restoreSession(current);
    if (!next) {
      logout();
      toast(tr('You have been signed out'), { description: tr('This account was removed or made inactive by the school office.'), variant: 'info' });
    } else if (JSON.stringify(next) !== JSON.stringify(current)) {
      persistUser(next, isRemembered(current), current);
      setUser(next);
    }
  }), [logout, toast]);

  // Signing out of an account signs it out in every tab, as before.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      const current = userRef.current;
      if (event.key !== USER_KEY || event.newValue !== null || !event.oldValue || !current) return;
      try {
        const removed = JSON.parse(event.oldValue) as AuthUser;
        if (removed.id === current.id && removed.role === current.role) logout();
      } catch { /* Not a saved account. */ }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [logout]);

  const toggleBackgroundMotion = useCallback(() => setBackgroundMotion((prev) => !prev), []);
  const toggleTheme = useCallback(() => {
    const swap = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
    const page = document as Document & { startViewTransition?: (update: () => void) => { ready: Promise<void>; finished: Promise<void> } };
    if (!page.startViewTransition || prefersReducedMotion()) { swap(); return; }
    const change = page.startViewTransition(() => flushSync(swap));
    // Pressing the button again cuts the first fade short; that is not an error.
    change.ready.catch(() => undefined);
    change.finished.catch(() => undefined);
  }, []);
  const setLanguage = useCallback((lang: Language) => {
    void loadLanguage(lang).catch(() => undefined).then(() => setLanguageState(lang));
  }, []);
  const toggleLanguage = useCallback(() => setLanguage(language === 'en' ? 'hi' : 'en'), [language, setLanguage]);
  const t = useCallback((key: string, vars?: Record<string, string | number>) => translate(language, key, vars), [language]);

  const value = useMemo<AppContextValue>(() => ({
    user, login, loginDemo, logout, refreshUser, theme, toggleTheme, backgroundMotion, toggleBackgroundMotion, language, setLanguage, toggleLanguage, t, toasts, toast, dismissToast,
  }), [user, login, loginDemo, logout, refreshUser, theme, toggleTheme, backgroundMotion, toggleBackgroundMotion, language, setLanguage, toggleLanguage, t, toasts, toast, dismissToast]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>.');
  return ctx;
}
