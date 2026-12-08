// The learner's optional display name ("What should your coach call you?").
//
// Typed on the landing page, kept in the browser (lib/local-history.ts) and
// sent with each start request so the coach prompt can use it for that
// session. Never logged, never mirrored to the optional progress store.
// Pure module: no storage, network or React.
import type { Term } from './curriculum/schema';

export const LEARNER_NAME_MAX = 40;

// Control characters, line and paragraph separators, bidi controls, and the prompt-delimiter characters < > and backtick.
const STRIP = /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}<>`]/gu;

/**
 * A safe display name, or null when there is none. Trims, collapses
 * whitespace, strips control characters, newlines, bidi controls and the
 * characters `<`, `>` and backtick, and caps at 40 characters (code points,
 * never splitting a surrogate pair). Any script is allowed; at least one
 * letter is required.
 */
export function normalizeLearnerName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.normalize('NFC').replace(STRIP, ' ').replace(/\s+/gu, ' ').trim();
  const capped = Array.from(cleaned).slice(0, LEARNER_NAME_MAX).join('').trim();
  return /\p{L}/u.test(capped) ? capped : null;
}

const LATIN_NAME = /^[\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}\s]+$/u;
const DISPLAY_SCRIPT = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Common}\p{Script=Inherited}\s]+$/u;

/**
 * Whether a card's placeholder can show this name: the card's placeholder is
 * written in Latin or Greek letters and the name in Latin letters. Kana,
 * Hangul and Devanagari cards keep their placeholder (no transliteration).
 */
export function canShowNameOnCard(placeholder: string, name: string): boolean {
  return DISPLAY_SCRIPT.test(placeholder) && LATIN_NAME.test(name);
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
 * - Where `canShowNameOnCard` allows it, the card shows the learner's name in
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
    const text = show ? term.text.replace(slot.text, () => learner) : term.text;
    const extra = [term.text.replace(slot.text, () => learner), ...(slot.frames ?? []).map((frame) => fillFrame(frame, learner))];
    const accept = Array.from(new Set([...(term.accept ?? []), ...(show ? [term.text] : []), ...extra])).filter((form) => form !== text);
    return {
      ...term,
      text,
      ...(show && term.reading && slot.reading ? { reading: term.reading.replace(slot.reading, () => learner) } : {}),
      ...(term.pronunciation ? { pronunciation: term.pronunciation.replace(slot.english, () => show ? learner : slot.english) } : {}),
      ...(show ? { english: term.english.replace(slot.english, () => learner) } : {}),
      accept,
    };
  });
}
