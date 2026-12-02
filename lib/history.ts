// Saved progress: the shape, validation and merging of derived practice facts.
//
// History holds facts derived by lib/game.ts (stars, medals, which cards were
// said, fixed fixtures, practice days, badges). It never holds transcripts,
// quotes, feedback or scores. Pure module: no storage, network or React.
import { LESSON_IDS, LEVELS, PRACTICE_LANGUAGES, getLesson, lessonKey, type LessonSelection } from './lessons';

export type SavedTier = 'said' | 'own' | 'again';

export interface LessonHistory {
  bestStars: 0 | 1 | 2 | 3;
  sceneMedal: boolean;
  /** Vocabulary index → best tier and the first/last session it was said in. */
  cards: Record<number, { tier: SavedTier; firstSessionAt: number; lastSessionAt: number }>;
  /** Error-fixture indices the learner fixed at least once (v2). */
  fixed: number[];
  lastPracticedAt: number;
}

export interface LocalHistory {
  version: 2;
  /** Keyed by `lessonKey` (`language:level:lessonId`). */
  lessons: Record<string, LessonHistory>;
  /** Local calendar days (YYYY-MM-DD) with at least one learner turn, sorted, unique. */
  practiceDays: string[];
  /** Badge id → first-earned time (ms). Never revoked. */
  badges: Record<string, number>;
}

export const HISTORY_VERSION = 2;
export const EMPTY_HISTORY: LocalHistory = Object.freeze({ version: 2, lessons: {}, practiceDays: [], badges: {} }) as LocalHistory;
export const HISTORY_LIMITS = { practiceDays: 366, maxBytes: 32 * 1024, maxTime: Date.UTC(2100, 0, 1) } as const;

const TIER_RANK: Record<SavedTier, number> = { said: 0, own: 1, again: 2 };
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Every lesson key the registry knows, with its selection. */
export const KNOWN_LESSONS: ReadonlyMap<string, LessonSelection> = new Map(
  PRACTICE_LANGUAGES.flatMap(({ id: language }) => LEVELS.flatMap(({ id: level }) =>
    LESSON_IDS.map((lessonId) => {
      const selection = { language, level, lessonId } as LessonSelection;
      return [lessonKey(selection), selection] as const;
    }))),
);

const clampTime = (value: number) => Math.min(Math.max(Math.round(value), 0), HISTORY_LIMITS.maxTime);
const sortedUnique = (values: Iterable<number>) => Array.from(new Set(values)).sort((a, b) => a - b);
const capDays = (days: Iterable<string>) => Array.from(new Set(days)).sort().slice(-HISTORY_LIMITS.practiceDays);

/**
 * Merge two histories. Commutative, associative and idempotent, so two tabs,
 * two browsers of the same learner cookie or a stale copy never lose progress:
 * best stars, medal OR, best card tier with earliest first and latest last
 * session, union of fixed fixtures, days and badges (earliest earned time).
 */
export function mergeHistories(a: LocalHistory, b: LocalHistory): LocalHistory {
  const lessons: Record<string, LessonHistory> = {};
  for (const key of new Set([...Object.keys(a.lessons), ...Object.keys(b.lessons)])) {
    const x = a.lessons[key];
    const y = b.lessons[key];
    if (!x || !y) { lessons[key] = structuredClone((x ?? y)!); continue; }
    const cards: LessonHistory['cards'] = {};
    for (const index of new Set([...Object.keys(x.cards), ...Object.keys(y.cards)].map(Number))) {
      const p = x.cards[index];
      const q = y.cards[index];
      if (!p || !q) { cards[index] = { ...(p ?? q)! }; continue; }
      cards[index] = {
        tier: TIER_RANK[p.tier] >= TIER_RANK[q.tier] ? p.tier : q.tier,
        firstSessionAt: Math.min(p.firstSessionAt, q.firstSessionAt),
        lastSessionAt: Math.max(p.lastSessionAt, q.lastSessionAt),
      };
    }
    lessons[key] = {
      bestStars: Math.max(x.bestStars, y.bestStars) as LessonHistory['bestStars'],
      sceneMedal: x.sceneMedal || y.sceneMedal,
      cards,
      fixed: sortedUnique([...x.fixed, ...y.fixed]),
      lastPracticedAt: Math.max(x.lastPracticedAt, y.lastPracticedAt),
    };
  }
  const badges: Record<string, number> = { ...a.badges };
  for (const [id, at] of Object.entries(b.badges)) badges[id] = id in badges ? Math.min(badges[id], at) : at;
  return { version: 2, lessons, practiceDays: capDays([...a.practiceDays, ...b.practiceDays]), badges };
}

export type ParseResult = { ok: true; history: LocalHistory } | { ok: false; error: string };

/**
 * Validate history from an untrusted source and migrate v1 → v2.
 * - `strict` (server, client-supplied payloads): any unknown lesson key,
 *   card index, tier, fixture, day or badge, or a wrong type, is an error.
 * - `lenient` (the browser's own storage): invalid parts are dropped; an
 *   unreadable or unknown version yields `EMPTY_HISTORY`.
 * Numbers are clamped in both modes; arrays are capped.
 */
export function parseHistory(value: unknown, mode: 'strict' | 'lenient', knownBadges: readonly string[] = []): ParseResult {
  const fail = (error: string): ParseResult => (mode === 'strict' ? { ok: false, error } : { ok: true, history: { ...EMPTY_HISTORY, lessons: {}, practiceDays: [], badges: {} } });
  const isObject = (entry: unknown): entry is Record<string, unknown> => !!entry && typeof entry === 'object' && !Array.isArray(entry);
  if (!isObject(value)) return fail('history must be an object');
  if (value.version !== 1 && value.version !== 2) return fail(`unsupported history version ${JSON.stringify(value.version ?? null)}`);
  if (!isObject(value.lessons) || !Array.isArray(value.practiceDays) || !isObject(value.badges)) return fail('history needs lessons, practiceDays and badges');

  const problems: string[] = [];
  const reject = (problem: string) => { problems.push(problem); return mode === 'strict'; };
  const lessons: Record<string, LessonHistory> = {};
  for (const [key, raw] of Object.entries(value.lessons)) {
    const selection = KNOWN_LESSONS.get(key);
    if (!selection) { if (reject(`unknown lesson ${JSON.stringify(key)}`)) break; continue; }
    if (!isObject(raw) || typeof raw.bestStars !== 'number' || !isObject(raw.cards) || typeof raw.lastPracticedAt !== 'number') {
      if (reject(`malformed lesson ${key}`)) break;
      continue;
    }
    const lesson = getLesson(selection);
    const cards: LessonHistory['cards'] = {};
    for (const [rawIndex, card] of Object.entries(raw.cards)) {
      const index = Number(rawIndex);
      const valid = Number.isInteger(index) && index >= 0 && index < lesson.vocabulary.length && isObject(card)
        && (card.tier === 'said' || card.tier === 'own' || card.tier === 'again')
        && typeof card.firstSessionAt === 'number' && Number.isFinite(card.firstSessionAt)
        && typeof card.lastSessionAt === 'number' && Number.isFinite(card.lastSessionAt);
      if (!valid) { reject(`malformed card ${key}#${rawIndex}`); continue; }
      const first = clampTime(card.firstSessionAt as number);
      cards[index] = { tier: card.tier as SavedTier, firstSessionAt: first, lastSessionAt: Math.max(first, clampTime(card.lastSessionAt as number)) };
    }
    const fixedRaw = value.version === 1 || raw.fixed === undefined ? [] : raw.fixed;
    const fixed: number[] = [];
    if (!Array.isArray(fixedRaw) || fixedRaw.length > lesson.errors.length * 2) reject(`malformed fixed list ${key}`);
    else for (const entry of fixedRaw) {
      if (Number.isInteger(entry) && entry >= 0 && entry < lesson.errors.length) fixed.push(entry);
      else reject(`unknown fixture ${key}#${String(entry)}`);
    }
    lessons[key] = {
      bestStars: Math.min(Math.max(Math.round(Number.isFinite(raw.bestStars) ? raw.bestStars : 0), 0), 3) as LessonHistory['bestStars'],
      sceneMedal: raw.sceneMedal === true,
      cards,
      fixed: sortedUnique(fixed),
      lastPracticedAt: clampTime(Number.isFinite(raw.lastPracticedAt) ? raw.lastPracticedAt : 0),
    };
  }
  if (value.practiceDays.length > HISTORY_LIMITS.practiceDays * 2) reject('too many practice days');
  const days = value.practiceDays.filter((day): day is string => {
    const ok = typeof day === 'string' && DAY.test(day);
    if (!ok) reject(`malformed practice day ${JSON.stringify(day)}`);
    return ok;
  });
  const badges: Record<string, number> = {};
  for (const [id, at] of Object.entries(value.badges)) {
    if (!knownBadges.includes(id) || typeof at !== 'number' || !Number.isFinite(at)) { reject(`unknown badge ${JSON.stringify(id)}`); continue; }
    badges[id] = clampTime(at);
  }
  if (mode === 'strict' && problems.length) return { ok: false, error: problems[0] };
  return { ok: true, history: { version: 2, lessons, practiceDays: capDays(days), badges } };
}

/** The last seven local days ending `today` (YYYY-MM-DD), and totals. Never a streak. */
export function practiceWeek(history: LocalHistory, today: string): { days: { day: string; practiced: boolean }[]; daysThisWeek: number; totalDays: number } {
  const practiced = new Set(history.practiceDays);
  const [year, month, date] = today.split('-').map(Number);
  const days = Array.from({ length: 7 }, (_, offset) => {
    const day = new Date(Date.UTC(year, month - 1, date - 6 + offset)).toISOString().slice(0, 10);
    return { day, practiced: practiced.has(day) };
  });
  return { days, daysThisWeek: days.filter(({ practiced: on }) => on).length, totalDays: practiced.size };
}

/**
 * Vocabulary indices of the selected lesson that the learner said in an
 * earlier session, for `ClientStartRequest.review_terms` (at most six).
 */
export function reviewTermsFor(history: LocalHistory, selection: LessonSelection): number[] {
  const cards = history.lessons[lessonKey(selection)]?.cards ?? {};
  return Object.keys(cards).map(Number).sort((a, b) => a - b).slice(0, 6);
}
