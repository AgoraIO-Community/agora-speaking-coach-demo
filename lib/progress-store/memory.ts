import type { LocalHistory } from '../history';
import { STORE_LIMITS, assertLearnerId, serialize, type ProgressStore } from './types';

/** Process memory. Lost on restart; fine for a demo or a single dev server. */
export function createMemoryStore(limit: number = STORE_LIMITS.learners): ProgressStore {
  const records = new Map<string, string>();
  return {
    kind: 'memory',
    async get(id) {
      assertLearnerId(id);
      const raw = records.get(id);
      return raw ? (JSON.parse(raw) as LocalHistory) : null;
    },
    async put(id, history) {
      assertLearnerId(id);
      const raw = serialize(history);
      records.delete(id);
      records.set(id, raw);
      while (records.size > limit) records.delete(records.keys().next().value!);
    },
    async delete(id) {
      assertLearnerId(id);
      records.delete(id);
    },
  };
}
