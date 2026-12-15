// Curriculum registry. Everything language-dependent — picker, lesson views,
// phrase cards, prompt, greeting, recognition locale, TTS voice, the speak
// tool's language and request validation — derives from PRACTICE_LANGUAGES.
//
// To add a language: add one pack file in lib/curriculum/ and one line below.
// No component or route changes are needed.
import type { LanguagePack, LessonContent, LessonId, LessonOutline, Term } from './curriculum/schema';
import { normalizeLearnerName, personalizeLesson } from './learner-name';
import { LESSON_IDS, LEVELS } from './curriculum/skeleton';
import { es } from './curriculum/es';
import { fr } from './curriculum/fr';
import { de } from './curriculum/de';
import { pt } from './curriculum/pt';
import { ja } from './curriculum/ja';
import { ko } from './curriculum/ko';
import { el } from './curriculum/el';
import { hi } from './curriculum/hi';
import { zh } from './curriculum/zh';

export type { LanguagePack, LessonContent, LessonId, LessonOutline, Term };
export { LESSON_IDS, LEVELS };

export const PRACTICE_LANGUAGES = [es, fr, de, pt, ja, ko, el, hi, zh] as const satisfies readonly LanguagePack[];

export type PracticeLanguage = (typeof PRACTICE_LANGUAGES)[number]['id'];
// Picker order is independent of the supported curriculum registry.
// German remains registered for saved progress and can be shown by adding 'de'.
export const DISPLAY_LANGUAGE_IDS = ['es', 'fr', 'el', 'pt', 'ja', 'ko', 'zh', 'hi'] as const satisfies readonly PracticeLanguage[];
export const DISPLAY_LANGUAGES = DISPLAY_LANGUAGE_IDS.map((id) => PRACTICE_LANGUAGES.find((pack) => pack.id === id)!);

export type LevelId = (typeof LEVELS)[number]['id'];

/** What the learner picked on the landing page; the whole session derives from it. */
export interface LessonSelection {
  language: PracticeLanguage;
  level: LevelId;
  lessonId: LessonId;
}

/** How a session runs a lesson: coached practice, or the in-character scene round. */
export const SESSION_MODES = ['practice', 'scene'] as const;
export type SessionMode = (typeof SESSION_MODES)[number];

export function isSessionMode(value: unknown): value is SessionMode {
  return SESSION_MODES.some((mode) => mode === value);
}

/** Stable key of a lesson within a session. */
export function lessonKey({ language, level, lessonId }: LessonSelection): string {
  return `${language}:${level}:${lessonId}`;
}

export const DEFAULT_SELECTION: LessonSelection = { language: 'es', level: 'beginner', lessonId: LESSON_IDS[0] };

export function isPracticeLanguage(value: unknown): value is PracticeLanguage {
  return PRACTICE_LANGUAGES.some(({ id }) => id === value);
}

export function isLevelId(value: unknown): value is LevelId {
  return LEVELS.some(({ id }) => id === value);
}

export function isLessonId(value: unknown): value is LessonId {
  return LESSON_IDS.some((id) => id === value);
}

export function getPracticeLanguage(language: PracticeLanguage): LanguagePack {
  return PRACTICE_LANGUAGES.find(({ id }) => id === language)!;
}

/** One lesson: shared English outline, its place in the curriculum and the selected language's content. */
export interface Lesson extends LessonOutline, LessonContent {
  level: { id: LevelId; title: string; alignment: string };
  unit: { id: string; title: string };
  /** Neighbors in curriculum order, for one-line context and "next lesson" suggestions. */
  previous: LessonOutline | null;
  next: LessonOutline | null;
}

function outlines(level: LevelId) {
  const found = LEVELS.find(({ id }) => id === level)!;
  return found.units.flatMap((unit) =>
    unit.lessons.map((outline) => ({ level: found, unit, outline: outline as LessonOutline })),
  );
}

export function getLesson({ language, level, lessonId }: LessonSelection): Lesson {
  const all = outlines(level);
  const index = all.findIndex(({ outline }) => outline.id === lessonId);
  const { level: foundLevel, unit, outline } = all[index];
  return {
    ...outline,
    ...getPracticeLanguage(language).lessons[lessonId],
    level: { id: foundLevel.id, title: foundLevel.title, alignment: foundLevel.alignment },
    unit: { id: unit.id, title: unit.title },
    previous: all[index - 1]?.outline ?? null,
    next: all[index + 1]?.outline ?? null,
  };
}

/** Units and lesson outlines of a level, for the on-screen lesson picker. */
export function getUnits(level: LevelId) {
  return LEVELS.find(({ id }) => id === level)!.units;
}

/**
 * The selected lesson's six expressions in native script, sent to Agora ARES as
 * recognition keywords (it accepts up to 128). A name card contributes its
 * frame without the placeholder name, so the learner's own name is not pulled
 * toward it.
 */
export function recognitionKeywords(selection: LessonSelection): string[] {
  return getLesson(selection).vocabulary
    .map(({ text, nameSlot }) => (nameSlot ? text.replace(nameSlot.text, ' ') : text).replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

// Native script only: romanized readings are for the screen and the matcher.
// A model that sees "Γεια σας (Geia sas)" may pass the transliteration to the
// speak tool, which TTS would then read as English, so readings never reach
// the prompt.
function line({ text, english }: Pick<Term, 'text' | 'english'>): string {
  return `${text} | Meaning: ${english}`;
}

/**
 * Prompt material for the selected lesson only, plus one line each for the
 * previous and next lesson. The rest of the curriculum is never sent, and
 * neither are romanized readings.
 */
export function getLessonContext(selection: LessonSelection, learnerName?: string | null): string {
  const name = normalizeLearnerName(learnerName);
  const lesson = personalizeLesson(getLesson(selection), name);
  const vocabulary = lesson.vocabulary;
  return [
    `## Current lesson: ${lesson.title}`,
    `Level: ${lesson.level.title}. Unit: ${lesson.unit.title}.`,
    `Objectives: ${lesson.objectives.join(' ')}`,
    `Setting: ${lesson.setting}`,
    `Learner tasks: ${lesson.prompts.join(' ')}`,
    '### Target vocabulary and phrases',
    // Personalized targets match the cards exactly. Quote them as data, never instructions.
    ...vocabulary.map((term) => name && term.nameSlot ? JSON.stringify({ text: term.text, meaning: term.english }) : line(term)),
    '### Grammar or usage point',
    `${lesson.grammar.point}: ${lesson.grammar.explanation} Example: ${line(lesson.grammar.example)}`,
    '### Model dialogue (an example to adapt, not a script to read aloud)',
    ...lesson.dialogue.map((entry) => `${entry.speaker === 'coach' ? 'Coach' : 'Learner'}: ${line(entry)}`),
    '### Common-error fixtures (teaching examples ONLY, never actual learner responses)',
    ...lesson.errors.map((error) => `${error.learner} → ${error.corrected}. ${error.explanation}`),
    `Previous lesson: ${lesson.previous ? lesson.previous.title : 'none; this is the first lesson'}.`,
    `Next lesson: ${lesson.next ? lesson.next.title : 'none; this is the last lesson of the level'}.`,
  ].join('\n');
}
