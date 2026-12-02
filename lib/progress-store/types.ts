// Server-saved progress: the adapter contract. Optional and off by default.
// A store mirrors one LocalHistory per anonymous learner id; it is not a
// login, not a cross-device identity and not a database of transcripts.
import type { LocalHistory } from '../history';

export interface ProgressStore {
  readonly kind: 'memory' | 'file';
  get(learnerId: string): Promise<LocalHistory | null>;
  put(learnerId: string, history: LocalHistory): Promise<void>;
  delete(learnerId: string): Promise<void>;
}

export const STORE_LIMITS = {
  /** Memory adapter: oldest learners are dropped beyond this. */
  learners: 10_000,
  /** Serialized history size per learner. */
  bytes: 32 * 1024,
} as const;

/** Learner ids are opaque, URL-safe and fixed-length enough to be file names. */
export const LEARNER_ID = /^[A-Za-z0-9_-]{22,64}$/;

export function assertLearnerId(id: string): void {
  if (!LEARNER_ID.test(id)) throw new Error('Invalid learner id');
}

export function serialize(history: LocalHistory): string {
  const raw = JSON.stringify(history);
  if (raw.length > STORE_LIMITS.bytes) throw new Error('History exceeds the size cap');
  return raw;
}
