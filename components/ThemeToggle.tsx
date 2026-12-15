'use client';

import { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';
import { Button } from './ui/button';

const KEY = 'speaking-coach-theme-v1';
const EVENT = 'speaking-coach-theme-change';
function subscribe(notify: () => void) {
  window.addEventListener(EVENT, notify);
  const sync = (event: StorageEvent) => {
    if (event.key !== KEY && event.key !== null) return;
    const theme = event.newValue === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.uiMode = theme;
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    notify();
  };
  window.addEventListener('storage', sync);
  return () => {
    window.removeEventListener(EVENT, notify);
    window.removeEventListener('storage', sync);
  };
}
function snapshot() {
  return document.documentElement.dataset.theme === 'light';
}

export function ThemeToggle() {
  const light = useSyncExternalStore(subscribe, snapshot, () => false);
  const label = light ? 'Switch to dark theme' : 'Switch to light theme';
  function toggle() {
    const theme = light ? 'dark' : 'light';
    document.documentElement.dataset.uiMode = theme;
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try { localStorage.setItem(KEY, theme); } catch { /* Appearance still works when storage is blocked. */ }
    window.dispatchEvent(new Event(EVENT));
  }
  return (
    <Button variant="ghost" size="sm" onClick={toggle} aria-label={label} title={label}>
      {light ? <Moon data-icon="inline-start" /> : <Sun data-icon="inline-start" />}
      <span className="header-action-label">{light ? 'Dark' : 'Light'}</span>
    </Button>
  );
}
