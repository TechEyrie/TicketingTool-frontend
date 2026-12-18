'use client';

import { Moon, Sun } from 'lucide-react';
import * as React from 'react';

import { cn } from '@/lib/utils';

export type ThemeMode = 'light' | 'dark' | 'system';

export const THEME_KEY = 'saqrih-theme';
export const THEME_EVENT = 'saqrih-theme-change';

/** Inline script that sets the theme before paint, so there is no white flash. */
export const themeScript = `(function(){try{var k='${THEME_KEY}';var s=localStorage.getItem(k);var d=s==='dark'||((!s||s==='system')&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.classList.add('dark')}}catch(e){}})();`;

function systemPrefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** The saved choice. No saved choice means: follow the computer. */
export function readThemeMode(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch {
    // Private mode can block storage. We fall back to the computer setting.
  }
  return 'system';
}

/** Paint one mode on <html>, and keep native controls in step with it. */
export function applyTheme(mode: ThemeMode): void {
  const dark = mode === 'dark' || (mode === 'system' && systemPrefersDark());
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}

/** Save the choice and paint it. Every toggle and setting listens for this. */
export function setThemeMode(mode: ThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, mode);
  } catch {
    // Private mode can block storage. The page still works for this visit.
  }
  applyTheme(mode);
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function useThemeMode(): [ThemeMode, (mode: ThemeMode) => void] {
  const [mode, setMode] = React.useState<ThemeMode>('system');

  React.useEffect(() => {
    setMode(readThemeMode());

    function sync() {
      setMode(readThemeMode());
    }

    // Another tab, or the settings page, changed the choice.
    function onStorage(event: StorageEvent) {
      if (event.key !== THEME_KEY) return;
      applyTheme(readThemeMode());
      sync();
    }

    // The computer switched theme while the person chose "System".
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    function onSystemChange() {
      if (readThemeMode() === 'system') applyTheme('system');
    }

    window.addEventListener(THEME_EVENT, sync);
    window.addEventListener('storage', onStorage);
    media.addEventListener('change', onSystemChange);
    return () => {
      window.removeEventListener(THEME_EVENT, sync);
      window.removeEventListener('storage', onStorage);
      media.removeEventListener('change', onSystemChange);
    };
  }, []);

  return [mode, setThemeMode];
}

/** One click: light goes to dark and dark goes to light. */
export function ThemeToggle({ className }: { className?: string }) {
  const [mode, setMode] = useThemeMode();
  const [dark, setDark] = React.useState(false);

  React.useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
  }, [mode]);

  return (
    <button
      type="button"
      onClick={() => {
        const next = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
        setThemeMode(next);
        setDark(next === 'dark');
      }}
      className={cn(
        'flex size-9 items-center justify-center rounded-[8px] text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground',
        className,
      )}
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={dark ? 'Switch to light theme' : 'Switch to dark theme'}
    >
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}

/** Light, Dark, or follow the computer. Used in Settings. */
export function ThemeChoice() {
  const [mode, setMode] = useThemeMode();
  const options: Array<{ value: ThemeMode; label: string; hint: string }> = [
    { value: 'light', label: 'Light', hint: 'Bright surfaces' },
    { value: 'dark', label: 'Dark', hint: 'Low light' },
    { value: 'system', label: 'System', hint: 'Matches this computer' },
  ];

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => setMode(option.value)}
          aria-pressed={mode === option.value}
          className={cn(
            'flex-1 rounded-[8px] border px-3 py-2 text-left transition-colors',
            mode === option.value
              ? 'border-accent bg-accent-soft'
              : 'border-border hover:bg-surface-muted',
          )}
        >
          <span
            className={cn(
              'block text-[12.5px] font-medium',
              mode === option.value ? 'text-accent' : 'text-foreground',
            )}
          >
            {option.label}
          </span>
          <span className="block text-[11px] text-muted-foreground">{option.hint}</span>
        </button>
      ))}
    </div>
  );
}
