// Game engine: deterministic, transcript-only progress for the card game.
//
// Pure functions over transcript segments. No React, storage or model. Only
// completed learner turns earn anything, and every value only ever grows as
// completed turns are appended. A recognizer miss is "not yet", never a loss.
import type { InspectionMessage } from './inspection';
import { getLesson, lessonKey, type Lesson, type LessonSelection, type SessionMode, type Term } from './lessons';
import { createLearnerMatcher, createTermMatcher, expressionInTranscript, isPlaceholderText, type LessonSegment, type MatchKind } from './progress';
import { EMPTY_HISTORY, mergeHistories, type LessonHistory, type LocalHistory } from './history';
import { awardBadges } from './badges';
import { getPracticeLanguage } from './lessons';
import { personalizeTerms } from './learner-name';

export type { SessionMode, LocalHistory };
export { EMPTY_HISTORY };
export { getTermFollow, type TermFollow } from './progress';

/** Transcript captured while one lesson ran in one mode (one coach session). */
export interface GameSegment extends LessonSegment {
  mode: SessionMode;
}

/**
 * unseen: not in the transcript yet. heard: the coach said it. said: a
 * completed learner turn contains it. own: the learner said it without the
 * coach having just said it. again: said now and in an earlier session
 * (only when history is supplied).
 */
export type CardTier = 'unseen' | 'heard' | 'said' | 'own' | 'again';

export interface CardState extends Term {
  index: number;
  tier: CardTier;
  /** The coach has said it (in any turn, including one still being transcribed). */
  heard: boolean;
  /** Event turn id (`segmentIndex:messageId`) of the first completed learner turn containing it. */
  firstSaidTurnId?: string;
  /** 'exact' once any learner turn matched exactly; 'close' when only near-misses did ("The coach understood you"). */
  saidMatch?: MatchKind;
  ownTurnId?: string;
}

export interface TaskState {
  index: 0 | 1 | 2;
  prompt: string;
  done: boolean;
  /** 'card': a card's expression was said. 'judged': the optional task judge read the learner's own words as doing the task. */
  evidence?: 'card' | 'judged';
  evidenceTurnId?: string;
  /** Vocabulary index that evidenced the task ('card' evidence). */
  evidenceTerm?: number;
  /** Verbatim part of the learner turn the judge pointed to ('judged' evidence). */
  evidenceQuote?: string;
}

export type GameEventKind = 'card-said' | 'card-own' | 'pair' | 'fixed-it' | 'task-done' | 'all-tasks' | 'full-set' | 'scene-medal';

export interface GameEvent {
  /** Stable: `${segmentIndex}:${messageId}:${kind}:${detail}`. Diff ids to fire each animation once. */
  id: string;
  kind: GameEventKind;
  /** `${segmentIndex}:${messageId}` of the completed learner turn. */
  turnId: string;
  /** Vocabulary index (card-said, card-own, task-done). */
  term?: number;
  /** Task index (task-done). */
  task?: 0 | 1 | 2;
  /** Error-fixture index (fixed-it). */
  fixture?: number;
  /** card-said only: exact or near-miss ("close") transcript match. */
  match?: MatchKind;
  /** task-done only: what evidenced the task. */
  evidence?: 'card' | 'judged';
  /** The completed learner turn, verbatim. */
  quote: string;
}

export interface LessonGame {
  /** `language:level:lessonId`, as `lessonKey`. */
  key: string;
  selection: LessonSelection;
  lesson: Lesson;
  /** Modes this lesson ran in, in first-run order. */
  modes: SessionMode[];
  cards: CardState[];
  tasks: TaskState[];
  stars: 0 | 1 | 2 | 3;
  sceneMedal: boolean;
  /** Error-fixture indices fixed in this session (error said, then corrected). */
  fixed: number[];
  /** Number of completed learner turns. */
  learnerTurns: number;
  events: GameEvent[];
}

export interface SessionGame {
  /** Lessons in first-visit order. */
  lessons: LessonGame[];
  /** Up to three learner moments for the recap, preferring own > fixed-it > pair > card-said. */
  highlights: GameEvent[];
}

/**
 * Task evidence judged by the optional task judge (app/api/judge-tasks):
 * `turnId` is the game turn id (`segmentIndex:messageId`) of a completed
 * learner turn and `quote` a verbatim part of it.
 */
export interface JudgedEvidence {
  lessonKey: string;
  task: 0 | 1 | 2;
  turnId: string;
  quote: string;
}

const TIER_RANK: Record<CardTier, number> = { unseen: 0, heard: 1, said: 2, own: 3, again: 4 };
const HIGHLIGHT_RANK: Partial<Record<GameEventKind, number>> = { 'card-own': 0, 'fixed-it': 1, pair: 2, 'card-said': 3 };

interface Indexed {
  segment: GameSegment;
  segmentIndex: number;
}

function lessonGame(key: string, indexed: Indexed[], history?: LocalHistory | null, judged: readonly JudgedEvidence[] = [], learnerName?: string | null): LessonGame {
  const selection = indexed[0].segment.selection;
  const base = getLesson(selection);
  // The learner's own name on name cards (display and matching); unchanged without a name.
  const lesson: Lesson = learnerName ? { ...base, vocabulary: personalizeTerms(base.vocabulary, learnerName) } : base;
  const locale = selection.language;
  const match = createTermMatcher(lesson.vocabulary, locale);
  const matchLearner = createLearnerMatcher(lesson.vocabulary, locale);
  const prompts = lesson.prompts;
  const past = history?.lessons[key]?.cards ?? {};

  const cards: CardState[] = lesson.vocabulary.map((term, index) => ({ ...term, index, tier: 'unseen', heard: false }));
  const tasks: TaskState[] = lesson.taskTerms.map((_, index) => ({ index: index as 0 | 1 | 2, prompt: prompts[index] ?? '', done: false }));
  const fixtures = lesson.errors.map((fixture, index) => ({ fixture, index })).filter(({ fixture }) => fixture.spoken !== false);
  const errorSeen = new Set<number>();
  const fixed = new Set<number>();
  const events: GameEvent[] = [];
  const modes: SessionMode[] = [];
  let learnerTurns = 0;
  let sceneMedal = false;

  for (const { segment, segmentIndex } of indexed) {
    if (!modes.includes(segment.mode)) modes.push(segment.mode);
    const sceneTasks = new Set<number>();
    let previousCoach: boolean[] = cards.map(() => false);
    for (const message of segment.messages as InspectionMessage[]) {
      if (isPlaceholderText(message.text)) continue;
      const text = message.text.trim();
      if (message.role === 'agent') {
        previousCoach = match(text);
        previousCoach.forEach((found, index) => { if (found) cards[index].heard = true; });
        continue;
      }
      if (message.role !== 'user' || message.streaming) continue;
      learnerTurns++;
      const turnId = `${segmentIndex}:${message.id}`;
      const emit = (kind: GameEventKind, detail: string, extra: Partial<GameEvent> = {}) =>
        events.push({ id: `${turnId}:${kind}:${detail}`, kind, turnId, quote: text, ...extra });
      const kinds = matchLearner(text);
      const found = kinds.map(Boolean);
      const saidBefore = cards.filter((card) => card.firstSaidTurnId).length;
      kinds.forEach((kind, index) => {
        if (!kind) return;
        const card = cards[index];
        if (!card.firstSaidTurnId) { card.firstSaidTurnId = turnId; card.saidMatch = kind; emit('card-said', String(index), { term: index, match: kind }); }
        else if (kind === 'exact') card.saidMatch = 'exact';
        // `own` needs an exact match: a near-miss shows understanding, not unprompted recall of the exact form.
        if (kind === 'exact' && !card.ownTurnId && !previousCoach[index]) { card.ownTurnId = turnId; emit('card-own', String(index), { term: index }); }
      });
      if (found.filter(Boolean).length >= 2) emit('pair', '');
      for (const { fixture, index } of fixtures) {
        if (fixed.has(index)) continue;
        const error = expressionInTranscript({ text: fixture.learner }, text, locale, { outside: [fixture.corrected] });
        if (error) { errorSeen.add(index); continue; }
        if (errorSeen.has(index) && expressionInTranscript({ text: fixture.corrected }, text, locale)) {
          fixed.add(index);
          emit('fixed-it', `f${index}`, { fixture: index });
        }
      }
      lesson.taskTerms.forEach((terms, index) => {
        const evidence = terms.find((term) => found[term]);
        // Judged evidence counts only for this exact completed turn and a verbatim quote from it.
        const verdict = evidence === undefined
          ? judged.find((entry) => entry.lessonKey === key && entry.task === index && entry.turnId === turnId && entry.quote.trim() && text.includes(entry.quote.trim()))
          : undefined;
        if (evidence === undefined && !verdict) return;
        if (segment.mode === 'scene') sceneTasks.add(index);
        const task = tasks[index];
        if (task.done) return;
        if (evidence !== undefined) {
          Object.assign(task, { done: true, evidence: 'card', evidenceTurnId: turnId, evidenceTerm: evidence });
          emit('task-done', String(index), { term: evidence, task: index as 0 | 1 | 2, evidence: 'card' });
        } else {
          Object.assign(task, { done: true, evidence: 'judged', evidenceTurnId: turnId, evidenceQuote: verdict!.quote.trim() });
          emit('task-done', String(index), { task: index as 0 | 1 | 2, evidence: 'judged' });
        }
        if (tasks.every(({ done }) => done)) emit('all-tasks', '');
      });
      if (saidBefore < cards.length && cards.every((card) => card.firstSaidTurnId)) emit('full-set', '');
      if (segment.mode === 'scene' && !sceneMedal && sceneTasks.size === tasks.length) {
        sceneMedal = true;
        emit('scene-medal', '');
      }
    }
  }

  for (const card of cards) {
    if (card.firstSaidTurnId) card.tier = past[card.index] ? 'again' : card.ownTurnId ? 'own' : 'said';
    else card.tier = card.heard ? 'heard' : 'unseen';
  }
  const stars = tasks.filter(({ done }) => done).length as 0 | 1 | 2 | 3;
  return { key, selection, lesson, modes, cards, tasks, stars, sceneMedal, fixed: [...fixed].sort((a, b) => a - b), learnerTurns, events };
}

function group(segments: readonly GameSegment[]): Map<string, Indexed[]> {
  const groups = new Map<string, Indexed[]>();
  segments.forEach((segment, segmentIndex) => {
    const key = lessonKey(segment.selection);
    groups.set(key, [...(groups.get(key) ?? []), { segment, segmentIndex }]);
  });
  return groups;
}

/**
 * Game state of one lesson, merged over every segment of that lesson in the
 * session (repeat visits, practice and scene). Pass all session segments in
 * order (`[...archive, current]`) so event ids match `getSessionGame`;
 * `selection` defaults to the last segment's lesson. `history` must be the
 * snapshot from before this session started. `learnerName` (optional) shows
 * and accepts the learner's own name on name cards (`personalizeTerms`).
 */
export function getLessonGame(
  segments: readonly GameSegment[],
  selection: LessonSelection | null = segments.at(-1)?.selection ?? null,
  history?: LocalHistory | null,
  judged?: readonly JudgedEvidence[],
  learnerName?: string | null,
): LessonGame | null {
  if (!selection) return null;
  const key = lessonKey(selection);
  const indexed = group(segments).get(key);
  return indexed ? lessonGame(key, indexed, history, judged, learnerName) : null;
}

/** Game state for every lesson in the session plus up to three recap highlights. */
export function getSessionGame(segments: readonly GameSegment[], history?: LocalHistory | null, judged?: readonly JudgedEvidence[], learnerName?: string | null): SessionGame {
  const lessons = Array.from(group(segments), ([key, indexed]) => lessonGame(key, indexed, history, judged, learnerName));
  const order = new Map<string, number>();
  lessons.flatMap(({ events }) => events).forEach((event, index) => order.set(event.id, index));
  const candidates = lessons
    .flatMap(({ events }) => events)
    .filter(({ kind }) => HIGHLIGHT_RANK[kind] !== undefined)
    .sort((a, b) => HIGHLIGHT_RANK[a.kind]! - HIGHLIGHT_RANK[b.kind]! || order.get(a.id)! - order.get(b.id)!);
  const highlights: GameEvent[] = [];
  const quotes = new Set<string>();
  for (const event of candidates) {
    if (highlights.length === 3) break;
    if (quotes.has(event.quote)) continue;
    quotes.add(event.quote);
    highlights.push(event);
  }
  return { lessons, highlights };
}

/**
 * Fold one finished session into the saved history, then award newly earned
 * badges. Pure, monotonic and idempotent: best stars, medals, card tiers and
 * fixed fixtures never drop; practice days stay unique; badges are never
 * revoked. Lessons without learner turns are not recorded.
 */
export function mergeHistory(history: LocalHistory | null | undefined, session: SessionGame, now: number, localDay: string): LocalHistory {
  const lessons: Record<string, LessonHistory> = {};
  for (const game of session.lessons) {
    if (game.learnerTurns === 0) continue;
    const cards: LessonHistory['cards'] = {};
    for (const card of game.cards) {
      if (TIER_RANK[card.tier] >= TIER_RANK.said) cards[card.index] = { tier: card.tier as 'said' | 'own' | 'again', firstSessionAt: now, lastSessionAt: now };
    }
    lessons[game.key] = { bestStars: game.stars, sceneMedal: game.sceneMedal, cards, fixed: game.fixed, lastPracticedAt: now };
  }
  const practiced = Object.keys(lessons).length > 0;
  const sessionHistory: LocalHistory = { version: 2, lessons, practiceDays: practiced ? [localDay] : [], badges: {} };
  return awardBadges(mergeHistories(history ?? EMPTY_HISTORY, sessionHistory), now);
}

/** Data for a shareable session card: collected expressions and stars only. No quotes, feedback, score or learner name. */
export interface ShareCard {
  languageName: string;
  nativeName: string;
  lessons: { title: string; stars: 0 | 1 | 2 | 3; sceneMedal: boolean; said: string[] }[];
  /** Local day (YYYY-MM-DD). */
  date: string;
}

/** Share-card data for lessons with at least one completed learner turn; null when there are none. */
export function getShareCard(session: SessionGame, date: string): ShareCard | null {
  const practiced = session.lessons.filter(({ learnerTurns }) => learnerTurns > 0);
  if (practiced.length === 0) return null;
  const pack = getPracticeLanguage(practiced[0].selection.language);
  return {
    languageName: pack.name,
    nativeName: pack.nativeName,
    lessons: practiced.map((game) => ({
      title: game.lesson.title,
      stars: game.stars,
      sceneMedal: game.sceneMedal,
      // The lesson's own text, never a personalized card: a shared image carries no learner name.
      said: game.cards.filter(({ tier }) => TIER_RANK[tier] >= TIER_RANK.said).map(({ index }) => getLesson(game.selection).vocabulary[index].text),
    })),
    date,
  };
}
