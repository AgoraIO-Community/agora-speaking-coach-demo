// Store selection: PROGRESS_STORE=off|memory|file (default off).
// `file` writes under PROGRESS_STORE_DIR (default .scenario-data/progress,
// which is git- and docker-ignored). Off means no server-saved progress at all.
import path from 'node:path';
import { createFileStore } from './file';
import { createMemoryStore } from './memory';
import type { ProgressStore } from './types';

export type { ProgressStore } from './types';
export { STORE_LIMITS, LEARNER_ID } from './types';
export { createFileStore, createMemoryStore };

export const PROGRESS_STORE_KINDS = ['off', 'memory', 'file'] as const;

/** The configured store, null when off. Throws on an unknown value (reported by the route, never fatal). */
export function createProgressStore(env: Readonly<Record<string, string | undefined>> = process.env): ProgressStore | null {
  const kind = env.PROGRESS_STORE?.trim() || 'off';
  if (kind === 'off') return null;
  if (kind === 'memory') return createMemoryStore();
  if (kind === 'file') return createFileStore(path.resolve(/* turbopackIgnore: true */ env.PROGRESS_STORE_DIR?.trim() || '.scenario-data/progress'));
  throw new Error(`Unsupported PROGRESS_STORE "${kind}". Use one of: ${PROGRESS_STORE_KINDS.join(', ')}.`);
}

const holder = globalThis as { __progressStore?: { key: string; store: ProgressStore | null } };

/** Process-wide store, rebuilt when the configuration changes. */
export function getProgressStore(env: Readonly<Record<string, string | undefined>> = process.env): ProgressStore | null {
  const key = `${env.PROGRESS_STORE ?? ''}|${env.PROGRESS_STORE_DIR ?? ''}`;
  if (holder.__progressStore?.key !== key) holder.__progressStore = { key, store: createProgressStore(env) };
  return holder.__progressStore.store;
}

/** Test hook: use this store until reset (undefined resets to the configured one). */
export function setProgressStoreForTests(store: ProgressStore | null | undefined, env: Readonly<Record<string, string | undefined>> = process.env): void {
  if (store === undefined) delete holder.__progressStore;
  else holder.__progressStore = { key: `${env.PROGRESS_STORE ?? ''}|${env.PROGRESS_STORE_DIR ?? ''}`, store };
}
