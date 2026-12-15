import { useSyncExternalStore } from 'react';

/**
 * Light / dark theme. Dark is the app's default look; the choice is remembered per device.
 * The attribute on <html> drives the CSS tokens (styles/theme.css); index.html applies a
 * saved choice before the first paint so a light page never flashes dark.
 */
export type Theme = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'cycling-atlas.theme';
const THEME_COLOR: Record<Theme, string> = { dark: '#000000', light: '#ffffff' };

function read(): Theme {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

let current: Theme = read();
const listeners = new Set<() => void>();

function apply(theme: Theme): void {
  const root = document.documentElement;
  if (theme === 'light') root.dataset.theme = 'light';
  else delete root.dataset.theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', theme);
}

export function setTheme(theme: Theme): void {
  if (theme === current) return;
  current = theme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Private mode: the choice lasts for this page only.
  }
  apply(theme);
  listeners.forEach((l) => l());
}

export function getTheme(): Theme {
  return current;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTheme(): [Theme, (theme: Theme) => void] {
  return [useSyncExternalStore(subscribe, getTheme), setTheme];
}

if (typeof window !== 'undefined') {
  apply(current);
  // A change in another tab applies here too.
  window.addEventListener('storage', (e) => {
    if (e.key !== THEME_STORAGE_KEY) return;
    const next = read();
    if (next === current) return;
    current = next;
    apply(next);
    listeners.forEach((l) => l());
  });
}
