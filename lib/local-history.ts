// Browser-saved progress: a tiny wrapper over localStorage.
//
// Stores derived facts only (lib/history.ts): never transcripts, quotes or
// feedback. The same key also holds the learner's optional display name
// (`learnerName`, lib/learner-name.ts) beside the history fields; it is not
// part of LocalHistory, so it is never mirrored to the optional server store,
// and clearing saved progress removes it too. SSR-safe: nothing touches `window` at import time. Every read
// tolerates missing, corrupt or old-version data and returns EMPTY_HISTORY;
// every write fails quietly (private windows and full storage happen).
import { BADGE_IDS } from './badges';
import { EMPTY_HISTORY, HISTORY_LIMITS, parseHistory, type LocalHistory } from './history';
import { normalizeLearnerName } from './learner-name';

export const HISTORY_STORAGE_KEY = 'speaking-coach:v1';

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function browserStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

const empty = (): LocalHistory => ({ ...EMPTY_HISTORY, lessons: {}, practiceDays: [], badges: {} });

/** Saved history, migrated to the current version, or an empty history. */
export function loadHistory(storage: StorageLike | null = browserStorage()): LocalHistory {
  try {
    const raw = storage?.getItem(HISTORY_STORAGE_KEY);
    if (!raw || raw.length > HISTORY_LIMITS.maxBytes) return empty();
    const parsed = parseHistory(JSON.parse(raw), 'lenient', BADGE_IDS);
    return parsed.ok ? parsed.history : empty();
  } catch {
    return empty();
  }
}

/** The saved display name, or null. Tolerates missing, corrupt or invalid data. */
export function loadLearnerName(storage: StorageLike | null = browserStorage()): string | null {
  try {
    const raw = storage?.getItem(HISTORY_STORAGE_KEY);
    if (!raw || raw.length > HISTORY_LIMITS.maxBytes) return null;
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? normalizeLearnerName((parsed as { learnerName?: unknown }).learnerName) : null;
  } catch {
    return null;
  }
}

function write(history: LocalHistory, learnerName: string | null, storage: StorageLike | null): boolean {
  try {
    const raw = JSON.stringify(learnerName ? { ...history, learnerName } : history);
    if (!storage || raw.length > HISTORY_LIMITS.maxBytes) return false;
    storage.setItem(HISTORY_STORAGE_KEY, raw);
    return true;
  } catch {
    return false;
  }
}

/** Save (or, when empty or invalid, remove) the display name, keeping the saved history. */
export function saveLearnerName(name: string | null, storage: StorageLike | null = browserStorage()): boolean {
  return write(loadHistory(storage), normalizeLearnerName(name), storage);
}

/** Save history, keeping the saved display name; returns false when storage is unavailable, full or the data is over the size cap. */
export function saveHistory(history: LocalHistory, storage: StorageLike | null = browserStorage()): boolean {
  return write(history, loadLearnerName(storage), storage);
}

export function clearHistory(storage: StorageLike | null = browserStorage()): void {
  try { storage?.removeItem(HISTORY_STORAGE_KEY); } catch { /* storage unavailable */ }
}

/** Local calendar day (YYYY-MM-DD) in `timeZone`, or the runtime's resolved IANA zone. */
export function localDay(now: number = Date.now(), timeZone?: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(now));
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}
