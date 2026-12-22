// The learner's optional display name ("What should your coach call you?").
//
// Typed on the landing page, kept in the browser (lib/local-history.ts) and
// sent with each start request so the coach prompt can use it for that
// session. Never logged, never mirrored to the optional progress store.
// Pure module: no storage, network or React.
import type { LessonContent, Term } from './curriculum/schema';

export const LEARNER_NAME_MAX = 40;

// Control characters, line and paragraph separators, bidi controls, and the prompt-delimiter characters < > [ ] and backtick.
const STRIP = /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}<>[\]`]/gu;

/**
 * A safe display name, or null when there is none. Trims, collapses
 * whitespace, strips control characters, newlines, bidi controls and the
 * characters `<`, `>`, `[`, `]` and backtick, and caps at 40 characters (code points,
 * never splitting a surrogate pair). Any script is allowed; at least one
 * letter is required.
 */
export function normalizeLearnerName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.normalize('NFC').replace(STRIP, ' ').replace(/\s+/gu, ' ').trim();
  const capped = Array.from(cleaned).slice(0, LEARNER_NAME_MAX).join('').trim();
  return /\p{L}/u.test(capped) ? capped : null;
}

/** Names remain exactly as typed; never invent a transliteration. */
export function canShowNameOnCard(placeholder: string, name: string): boolean {
  return Boolean(placeholder && normalizeLearnerName(name));
}

/** A name frame with its slot filled with a literal name (a function replacer, so `$&` in a name stays literal). */
function fillFrame(frame: string, name: string): string {
  return frame.replace(/\{name(?::(?:open|closed))?\}/g, () => name);
}

/**
 * The lesson's vocabulary personalized for one learner. Pure and
 * deterministic; without a name (or for terms without a `nameSlot`) the terms
 * are returned unchanged.
 * - Every term with a `nameSlot` also accepts its text and frames with the
 *   learner's own name typed in (for transcripts that keep the name as typed).
 * - For every supported script, the card shows the learner's name in
 *   place of the placeholder (text, reading and English), and the original
 *   text stays an accepted form.
 */
export function personalizeTerms<T extends Term>(terms: readonly T[], name: string | null | undefined): T[] {
  const learner = normalizeLearnerName(name);
  if (!learner) return terms.slice();
  return terms.map((term) => {
    const slot = term.nameSlot;
    if (!slot || !term.text.includes(slot.text)) return term;
    const show = canShowNameOnCard(slot.text, learner);
    const text = show ? (slot.displayFrame ? fillFrame(slot.displayFrame, learner) : term.text.replace(slot.text, () => learner)) : term.text;
    const extra = [term.text.replace(slot.text, () => learner), ...(slot.frames ?? []).map((frame) => fillFrame(frame, learner))];
    const accept = Array.from(new Set([...(term.accept ?? []), ...(show ? [term.text] : []), ...extra])).filter((form) => form !== text);
    return {
      ...term,
      text,
      ...(show && term.reading && slot.reading ? { reading: slot.readingFrame ? fillFrame(slot.readingFrame, learner) : term.reading.replace(slot.reading, () => learner) } : {}),
      ...(term.pronunciation ? { pronunciation: term.pronunciation.replace(slot.english, () => show ? learner : slot.english) } : {}),
      ...(show ? { english: term.english.replace(slot.english, () => learner) } : {}),
      accept,
    };
  });
}

/** Keep the practice cards and learner examples consistent; coach characters and error fixtures stay fictional. */
export function personalizeLesson<T extends LessonContent>(lesson: T, name: string | null | undefined): T {
  const learner = normalizeLearnerName(name);
  if (!learner) return lesson;
  const vocabulary = personalizeTerms(lesson.vocabulary, learner);
  const slots = lesson.vocabulary.flatMap((term, index) => term.nameSlot ? [{ original: term, personalized: vocabulary[index], slot: term.nameSlot }] : []);
  const example = <U extends Term>(term: U): U => {
    let result = { ...term };
    for (const { original, personalized, slot } of slots) {
      if (!result.text.includes(slot.text)) continue;
      // Prefer replacing the whole phrase, including language-specific name endings.
      const replace = (value: string, whole: string, replacement: string, placeholder: string) =>
        value.includes(whole) ? value.replaceAll(whole, () => replacement) : value.replaceAll(placeholder, () => learner);
      result = {
        ...result,
        text: replace(result.text, original.text, personalized.text, slot.text),
        english: replace(result.english, original.english, personalized.english, slot.english),
        ...(result.reading && original.reading && personalized.reading && slot.reading
          ? { reading: replace(result.reading, original.reading, personalized.reading, slot.reading) } : {}),
      };
    }
    return result;
  };
  return {
    ...lesson, vocabulary,
    grammar: { ...lesson.grammar, example: example(lesson.grammar.example) },
    dialogue: lesson.dialogue.map((entry) => entry.speaker === 'learner' ? example(entry) : entry),
  };
}
