// Client helper for the optional server-saved progress (no React).
// Local-first: the browser copy is the source of truth for the UI; the server
// is a mirror so the same learner cookie can pick up where it left off in
// another tab or after a reload. Not a login, not cross-device identity.
import { BADGE_IDS } from './badges';
import { mergeHistories, parseHistory, type LocalHistory } from './history';

/** GET/PUT /api/progress response. `enabled: false` when the server store is off. */
export type ProgressResponse =
  | { enabled: false }
  | { enabled: true; history: LocalHistory | null; error?: string };

/**
 * Send the local history, get back the server-merged one. Returns `local`
 * unchanged on any failure (store off, network error, invalid answer).
 */
export async function syncHistory(local: LocalHistory, fetchImpl: typeof fetch = fetch): Promise<LocalHistory> {
  try {
    const response = await fetchImpl('/api/progress', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ history: local }),
      credentials: 'same-origin',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return local;
    const body = await response.json() as ProgressResponse;
    if (!body.enabled || !body.history) return local;
    const parsed = parseHistory(body.history, 'lenient', BADGE_IDS);
    return parsed.ok ? mergeHistories(local, parsed.history) : local;
  } catch {
    return local;
  }
}
