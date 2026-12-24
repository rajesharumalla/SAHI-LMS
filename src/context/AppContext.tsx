import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AuthUser, Role } from '../types';
import { login as loginRequest, loginWithDemoAccount, restoreSession } from '../services/authService';
import { loadLanguage, setActiveLanguage, translate, type Language } from '../lib/i18n';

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

function persistUser(user: AuthUser | null, remember: boolean) {
  try {
    if (user && remember) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  } catch { /* Browser storage can be unavailable. */ }
  try {
    if (user && !remember) sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    else sessionStorage.removeItem(USER_KEY);
  } catch { /* The active session stays in memory. */ }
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
  const rememberUser = useRef(!readUserFrom(() => sessionStorage));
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
    setToasts((prev) => [...prev.slice(-3), item]);
    timers.current[id] = window.setTimeout(() => dismissToast(id), 4500);
  }, [dismissToast]);

  useEffect(() => () => {
    Object.values(timers.current).forEach((id) => window.clearTimeout(id));
  }, []);

  const startSession = useCallback((authUser: AuthUser, remember: boolean) => {
    rememberUser.current = remember;
    setUser(authUser);
    persistUser(authUser, remember);
    return authUser;
  }, []);

  const login = useCallback(async (role: Role, identifier: string, password: string, remember: boolean) =>
    startSession(await loginRequest(role, identifier, password), remember), [startSession]);

  const loginDemo = useCallback(async (role: Role, remember: boolean) =>
    startSession(await loginWithDemoAccount(role), remember), [startSession]);

  const logout = useCallback(() => {
    setUser(null);
    persistUser(null, false);
  }, []);

  const refreshUser = useCallback((patch: Partial<AuthUser>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      persistUser(next, rememberUser.current);
      return next;
    });
  }, []);

  const toggleBackgroundMotion = useCallback(() => setBackgroundMotion((prev) => !prev), []);
  const toggleTheme = useCallback(() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark')), []);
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
