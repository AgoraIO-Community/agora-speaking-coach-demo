// Anonymous learner identity for the optional server-saved progress.
// An opaque random id in an httpOnly, SameSite=Lax cookie, minted by the
// server on first use. No account and no personal data. It is NOT a login and
// NOT a cross-device identity: clearing cookies or using another browser
// starts a new anonymous learner.
import { randomBytes } from 'node:crypto';
import { LEARNER_ID } from './progress-store/types';

export const LEARNER_COOKIE = 'speaking_coach_learner';
const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

export const mintLearnerId = () => randomBytes(24).toString('base64url');

/** A valid learner id from the cookie value, or null. */
export function readLearnerId(value: string | undefined): string | null {
  return value && LEARNER_ID.test(value) ? value : null;
}

export function learnerCookie(id: string) {
  return {
    name: LEARNER_COOKIE,
    value: id,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/api/progress',
    maxAge: ONE_YEAR_SECONDS,
  };
}
