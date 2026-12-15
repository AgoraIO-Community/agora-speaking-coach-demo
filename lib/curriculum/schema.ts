// Curriculum schema shared by every practice language: level → unit → lesson.
//
// The English side of each lesson (title, can-do objectives, setting, practice
// prompts) lives once in `skeleton.ts`, so lessons are comparable across
// languages. Each language pack supplies the target-language side of the same
// lessons. All content is original teaching material, not learner history.
import type { LESSON_IDS } from './skeleton';

export type LessonId = (typeof LESSON_IDS)[number];

/** A target-language expression with its English meaning. */
export interface Term {
  /** Native script with normal accents and punctuation. */
  text: string;
  /** Romanization or reading aid. Required for packs that declare `readingAid`. */
  reading?: string;
  /** Approximate English sound guide for display only; capitals mark stress. */
  pronunciation?: string;
  english: string;
  /**
   * Extra transcript forms that count as this term for card marks: a
   * name-free frame (for terms that contain the fictional name or city), or a
   * kana/kanji or spelling variant. Matching only; never shown or sent to the
   * coach prompt. Each entry is matched under the same script rules as `text`,
   * and never inside another card's own expression.
   */
  accept?: readonly string[];
  /**
   * Vocabulary only: the fictional learner name inside this term (e.g. "Alex"
   * in "Me llamo Alex"), so the card can work with the learner's own name.
   * Matching and display data; never sent to the coach prompt.
   */
  nameSlot?: NameSlot;
}

/**
 * The fictional name in a vocabulary term. See `lib/learner-name.ts`.
 * - `text`, `reading`, `english`: the placeholder as written in the term's
 *   text, reading and English meaning. Cards written in Latin or Greek letters
 *   show a Latin-letter learner name in its place; other scripts keep the card
 *   unchanged (no transliteration).
 * - `frames`: extra name-free matching forms for scripts where a name cannot
 *   be left out of a leading frame (kana, Hangul). `{name}` marks the slot; it
 *   matches the learner's own name as typed, or a run of letters in the
 *   placeholder's script (Katakana with ー; Hangul). For Hangul,
 *   `{name:open}` requires the last syllable to have no final consonant and
 *   `{name:closed}` requires one (예요 / 이에요).
 */
export interface NameSlot {
  /** Optional display phrase avoiding suffixes that depend on an unknown name pronunciation. */
  displayFrame?: string;
  readingFrame?: string;
  text: string;
  reading?: string;
  english: string;
  frames?: readonly string[];
}

export interface DialogueLine extends Term {
  speaker: 'coach' | 'learner';
}

/** Teaching fixture only: a typical beginner error, never an actual learner response. */
export interface ErrorFixture {
  learner: string;
  corrected: string;
  /** Reading aid for the corrected form, where the pack declares `readingAid`. */
  reading?: string;
  /** Short English explanation. */
  explanation: string;
  /**
   * Whether the error and corrected forms sound different (default true).
   * `false` when they differ only in spelling or capitalization, so a
   * transcript cannot show the learner fixed it.
   */
  spoken?: boolean;
}

/** English side of a lesson, shared by all languages. */
export interface LessonOutline {
  id: LessonId;
  title: string;
  /** Can-do statements the lesson teaches toward. */
  objectives: readonly string[];
  /** Fictional U.S. setting for the role-play. */
  setting: string;
  /** Who the coach plays in the scene round, e.g. "a new neighbor ...". English; used in the scene prompt and greeting. */
  role: string;
  /** Tasks the learner is asked to perform in the target language. */
  prompts: readonly string[];
}

export interface UnitOutline {
  id: string;
  title: string;
  lessons: readonly LessonOutline[];
}

export interface LevelOutline {
  id: string;
  title: string;
  /** How this level maps to public frameworks; organizes lessons, never rates a learner. */
  alignment: string;
  units: readonly UnitOutline[];
}

/** Target-language side of one lesson. */
export interface LessonContent {
  /** Target vocabulary and phrases: exactly six, shown as cards during practice. */
  vocabulary: readonly Term[];
  /** One grammar or usage point. */
  grammar: { point: string; explanation: string; example: Term };
  /** Short model dialogue: four lines, coach first, alternating speakers. */
  dialogue: readonly DialogueLine[];
  /** Two common-error fixtures. */
  errors: readonly ErrorFixture[];
  /**
   * For each of the lesson's three learner tasks (skeleton `prompts`, in
   * order), the `vocabulary` indices whose production is evidence the task
   * was done; any one suffices. Game data only; never sent to the coach.
   */
  taskTerms: readonly [readonly number[], readonly number[], readonly number[]];
}

export interface LanguagePack {
  flag?: { symbol: string; country: string };
  /** BCP 47 code: request value and `lang` attribute. */
  id: string;
  /** English name used in the prompt and UI. */
  name: string;
  /** Name in the language itself, shown on the picker. */
  nativeName: string;
  /**
   * Speech recognition: BCP-47 locale (with region) sent to Agora ARES as the
   * second candidate language beside `en-US`, from Agora's real-time
   * transcription language table. Recognition is limited to these two.
   */
  recognitionLocale: string;
  /**
   * Optional Gemini TTS prebuilt voice for this language. Absent means the
   * shared default `RUNTIME_PROFILE.tts.voice`. Agora runs one TTS voice per
   * agent, so this voice speaks both the English coaching and the
   * target-language text sent through the `speak` tool. Change it here (code,
   * not environment) after listening.
   */
  voice?: string;
  /** Declared for non-Latin scripts; every Term must then carry `reading`. */
  readingAid?: { name: string; convention: string };
  /** Key to the optional English pronunciation guides. */
  pronunciationNote?: string;
  /** Public framework used to organize this language's objectives. */
  framework: { name: string; url: string; note: string };
  /** One entry per lesson in the skeleton; the type enforces equal coverage. */
  lessons: Record<LessonId, LessonContent>;
}
