import type { InspectionMessage } from './inspection';
import type { Lesson, LessonSelection, Term } from './lessons';
import { getLesson } from './lessons';

/** Transcript captured while one lesson was active. */
export interface LessonSegment {
  selection: LessonSelection;
  messages: InspectionMessage[];
}

/** A lesson vocabulary card plus what the transcript shows about it. */
export interface TermCard extends Term {
  /** The coach's transcript (including a turn still being transcribed) contains this expression. */
  modeled: boolean;
  /** A completed learner turn's transcript contains this expression. */
  produced: boolean;
}

/** Deterministic, transcript-only progress for one lesson. No model is involved. */
export interface LessonProgress {
  selection: LessonSelection;
  lesson: Lesson;
  cards: TermCard[];
  /** Completed learner turns, verbatim, for the recap to quote. */
  learnerTurns: string[];
}

// Matching rules. Recognized text is evidence that words were said, not an
// assessment of how they sounded. Case, spacing and punctuation never matter.
// How an expression is located depends on the Unicode script of the
// expression itself, never on the language id, so a new pack needs no code:
// - Han, Hiragana or Katakana (written without spaces): plain substring.
// - Hangul: substring that starts at a word boundary. Particles attach on the
//   right, so the right side is free; spacing inside the expression is free.
// - Everything else (Latin, Greek, Cyrillic, Devanagari, ...): the
//   expression's words must appear as a contiguous run of whole words.
// Latin and Greek expressions also match with accents removed on both sides
// (Adios for Adiós). No other script is folded: in Devanagari and similar
// scripts, combining marks are letters.

type Mode = 'substring' | 'left-boundary' | 'tokens';

/** A transcript prepared for matching: ` tok tok ` form, exact and accent-folded. */
interface Haystack {
  exact: string;
  folded: string;
}

interface Candidate {
  mode: Mode;
  exact: string[];
  /** Accent-folded tokens, only for Latin/Greek expressions. */
  folded: string[] | null;
}

const NO_SPACE_SCRIPT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const HANGUL = /\p{Script=Hangul}/u;
const FOLDABLE_LETTER = /[\p{Script=Latin}\p{Script=Greek}]/u;
const MASK = '\u0000';

function tokenize(text: string, locale: string): string[] {
  // The Devanagari nukta (U+093C) is dropped: transcripts often write ज़ as ज.
  // Zero-width (non-)joiners and soft hyphens are invisible and dropped too.
  return text
    .normalize('NFKC')
    .toLocaleLowerCase(locale)
    .replace(/[़‌‍­]/g, '')
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean);
}

function foldTokens(tokens: string[]): string[] {
  return tokens.map((token) => token.normalize('NFD').replace(/\p{M}+/gu, '').normalize('NFC')).filter(Boolean);
}

const join = (tokens: string[]) => ` ${tokens.join(' ')} `;

function modeOf(text: string): Mode {
  if (NO_SPACE_SCRIPT.test(text)) return 'substring';
  if (HANGUL.test(text)) return 'left-boundary';
  return 'tokens';
}

function isFoldable(text: string): boolean {
  const letters = text.match(/\p{L}/gu) ?? [];
  return letters.length > 0 && letters.every((letter) => FOLDABLE_LETTER.test(letter));
}

function candidate(text: string, locale: string): Candidate {
  const exact = tokenize(text, locale);
  return { mode: modeOf(text), exact, folded: isFoldable(text) ? foldTokens(exact) : null };
}

function haystack(text: string, locale: string): Haystack {
  const tokens = tokenize(text, locale);
  return { exact: join(tokens), folded: join(foldTokens(tokens)) };
}

/** Ranges [start, end) in `hay` (a ` tok tok ` string) where `needle` matches under `mode`. */
function findRanges(hay: string, mode: Mode, needle: string[]): [number, number][] {
  const ranges: [number, number][] = [];
  if (needle.length === 0) return ranges;
  if (mode === 'tokens') {
    const run = join(needle);
    for (let at = hay.indexOf(run); at !== -1; at = hay.indexOf(run, at + 1)) ranges.push([at + 1, at + run.length - 1]);
    return ranges;
  }
  // Compact forms: spaces removed, with a map back to positions in `hay`.
  let compact = '';
  const map: number[] = [];
  for (let index = 0; index < hay.length; index++) {
    if (hay[index] === ' ') continue;
    compact += hay[index];
    map.push(index);
  }
  const target = needle.join('');
  for (let at = compact.indexOf(target); at !== -1; at = compact.indexOf(target, at + 1)) {
    if (mode === 'left-boundary' && hay[map[at] - 1] !== ' ') continue;
    ranges.push([map[at], map[at + target.length - 1] + 1]);
  }
  return ranges;
}

function maskRanges(hay: string, ranges: [number, number][]): string {
  let out = hay;
  for (const [start, end] of ranges) out = out.slice(0, start) + out.slice(start, end).replace(/[^ ]/g, MASK) + out.slice(end);
  return out;
}

function matches(hay: Haystack, needle: Candidate): boolean {
  return findRanges(hay.exact, needle.mode, needle.exact).length > 0
    || (needle.folded !== null && findRanges(hay.folded, needle.mode, needle.folded).length > 0);
}

/** Hide every occurrence of `needle` so a shorter `accept` form cannot match inside another card's expression. */
function mask(hay: Haystack, needle: Candidate): Haystack {
  return {
    exact: maskRanges(hay.exact, findRanges(hay.exact, needle.mode, needle.exact)),
    folded: maskRanges(hay.folded, findRanges(hay.folded, needle.mode, needle.folded ?? foldTokens(needle.exact))),
  };
}

// --- Name frames (Term.nameSlot.frames) ---
//
// A frame such as `{name}です` or `저는 {name:closed}이에요` matches the frame
// words around a name slot. The slot is a run of letters in the script of the
// card's placeholder name (Katakana with the prolonged sound mark ー for
// アレックス, Hangul for 알렉스): up to 12 characters in kana/Hangul, up to
// three whole words in spaced scripts. Script-based, never language-based.
// Hangul `open` / `closed` slots check whether the slot's last syllable has a
// final consonant, so 저는 알렉스이에요 (the documented error) never counts
// through the 이에요 frame. The learner's own typed name is handled by
// `personalizeTerms` (lib/learner-name.ts) as a literal accept form.

interface Frame {
  mode: Mode;
  /** Regex source for the frame on ` tok tok ` (tokens mode) or the compact (spaceless) form. */
  source: string;
  slot: 'any' | 'open' | 'closed';
}

const SLOT_MARK = /\{name(?::(open|closed))?\}/;
const SLOT_SCRIPTS = ['Katakana', 'Hiragana', 'Han', 'Hangul', 'Latin', 'Greek', 'Cyrillic', 'Devanagari'] as const;
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function slotClass(placeholder: string): string | null {
  const scripts = SLOT_SCRIPTS.filter((script) => new RegExp(`\\p{Script=${script}}`, 'u').test(placeholder));
  if (scripts.length === 0) return null;
  return `[${scripts.map((script) => `\\p{Script=${script}}`).join('')}${scripts.includes('Katakana') ? '\u30FC' : ''}\\p{M}]`;
}

function prepareFrames(term: Term, locale: string): Frame[] {
  const slot = term.nameSlot;
  const letters = slot ? slotClass(slot.text) : null;
  if (!slot?.frames || !letters) return [];
  return slot.frames.flatMap((frame): Frame[] => {
    const found = frame.match(SLOT_MARK);
    if (!found || found.index === undefined) return [];
    const before = tokenize(frame.slice(0, found.index), locale);
    const after = tokenize(frame.slice(found.index + found[0].length), locale);
    const mode = modeOf(frame.replace(SLOT_MARK, slot.text));
    const kind = (found[1] as 'open' | 'closed' | undefined) ?? 'any';
    if (mode === 'tokens') {
      const words = [...before.map(escapeRegex), `(${letters}+(?: ${letters}+){0,2})`, ...after.map(escapeRegex)];
      return [{ mode, source: ` ${words.join(' ')}(?= )`, slot: kind }];
    }
    return [{ mode, source: `${escapeRegex(before.join(''))}(${letters}{1,12}?)${escapeRegex(after.join(''))}`, slot: kind }];
  });
}

/** Whether a Hangul syllable has a final consonant (batchim); null for any other character. */
function hangulClosed(char: string): boolean | null {
  const code = char.codePointAt(0) ?? 0;
  return code >= 0xac00 && code <= 0xd7a3 ? (code - 0xac00) % 28 !== 0 : null;
}

function findFrameRanges(hay: string, frame: Frame): [number, number][] {
  const ranges: [number, number][] = [];
  const slotOk = (slot: string) => {
    if (frame.slot === 'any') return true;
    const closed = hangulClosed(Array.from(slot).at(-1) ?? '');
    return closed === null ? false : closed === (frame.slot === 'closed');
  };
  if (frame.mode === 'tokens') {
    for (const found of hay.matchAll(new RegExp(frame.source, 'gu'))) {
      if (slotOk(found[1])) ranges.push([found.index + 1, found.index + found[0].length]);
    }
    return ranges;
  }
  let compact = '';
  const map: number[] = [];
  for (let index = 0; index < hay.length; index++) {
    if (hay[index] === ' ') continue;
    compact += hay[index];
    map.push(index);
  }
  // Try every start so a lazy slot can grow to the longest run that still fits the frame.
  const regex = new RegExp(`^${frame.source}`, 'u');
  for (let at = 0; at < compact.length; at++) {
    if (frame.mode === 'left-boundary' && hay[map[at] - 1] !== ' ') continue;
    const found = compact.slice(at).match(regex);
    if (!found || !slotOk(found[1])) continue;
    ranges.push([map[at], map[at + found[0].length - 1] + 1]);
  }
  return ranges;
}

const matchesFrame = (hay: Haystack, frame: Frame) => findFrameRanges(hay.exact, frame).length > 0;
const maskFrame = (hay: Haystack, frame: Frame): Haystack => ({ exact: maskRanges(hay.exact, findFrameRanges(hay.exact, frame)), folded: hay.folded });

interface PreparedTerm {
  own: Candidate;
  accept: Candidate[];
  frames: Frame[];
}

function prepareTerms(terms: readonly Term[], locale: string): PreparedTerm[] {
  return terms.map((term) => ({
    own: candidate(term.text, locale),
    accept: (term.accept ?? []).map((text) => candidate(text, locale)).filter(({ exact }) => exact.length > 0),
    frames: prepareFrames(term, locale),
  }));
}

/**
 * Whether the term at `index` appears in one transcript turn: its `text`, or
 * one of its `accept` forms outside any other card's own expression (so
 * asking "Where do you live?" never collects "I live in Chicago" through a
 * shorter accept form).
 */
function termInTurn(prepared: PreparedTerm[], index: number, hay: Haystack): boolean {
  const { own, accept, frames } = prepared[index];
  if (matches(hay, own)) return true;
  if (accept.length === 0 && frames.length === 0) return false;
  const masked = prepared.reduce((acc, other, otherIndex) => (otherIndex === index ? acc : mask(acc, other.own)), hay);
  return accept.some((form) => matches(masked, form)) || frames.some((frame) => matchesFrame(masked, frame));
}

/**
 * Whether one transcript turn contains an expression (its `text` or an
 * `accept` form) under the script rules above. Occurrences of the `outside`
 * expressions are hidden first, so a short form never matches inside a longer
 * one (an error form inside its own corrected form, for example). Sibling
 * cards are not considered; use `createTermMatcher` for lesson cards.
 */
export function expressionInTranscript(
  term: Pick<Term, 'text' | 'accept' | 'nameSlot'> & { reading?: string },
  transcript: string,
  locale: string,
  options: { outside?: readonly string[]; completedLearnerTurn?: boolean } = {},
): boolean {
  const hay = (options.outside ?? []).reduce((acc, text) => mask(acc, candidate(text, locale)), haystack(transcript, locale));
  if (termInTurn(prepareTerms([term as Term], locale), 0, hay)) return true;
  // Near-miss matching only for a completed learner turn (see createLearnerMatcher).
  if (!options.completedLearnerTurn) return false;
  const tokens = hay.folded.trim().split(' ').filter(Boolean).map((token) => (token.includes(MASK) ? null : token));
  return [...closeForms(term, locale), ...readingForms(term, locale)].some((form) => closeWindows(form, tokens).length > 0);
}

/**
 * Matcher for one lesson's cards: returns, for one transcript turn, whether
 * each term appears (by `text`, or by an `accept` form outside the other
 * cards' own expressions). Shared by card marks and the game engine.
 */
export function createTermMatcher(terms: readonly Term[], locale: string): (transcript: string) => boolean[] {
  const prepared = prepareTerms(terms, locale);
  return (transcript) => {
    const hay = haystack(transcript, locale);
    return prepared.map((_, index) => termInTurn(prepared, index, hay));
  };
}

// --- Near-miss ("close") matching for completed learner turns ---
//
// A beginner's accent can make the recognizer spell a phrase phonetically
// ("Me llamo" → "Megamo", "Miyamo"). The owner's rule: if it sounds close
// enough to be understood, it counts, and the UI says so honestly ("close").
// Applied ONLY to completed learner turns (never coach turns, never streaming
// text), ONLY to expressions written in Latin or Greek letters (plus the
// romanized readings of rule 5), and only after exact matching failed. Known
// limit: no near-miss matching on Devanagari (vowel signs are combining marks,
// so edit distance mixes letters and marks), Hangul (syllable blocks hide the
// jamo that sound alike) or Han/Kana (no letters to compare) text; in those
// scripts only a Latin transcript can match near-miss, through the reading.
//
// Rule, tuned against real transcripts and an English control paragraph:
// 1. Both sides become a phonetic key: accent-folded, spaces removed, a few
//    explicit sound rules (Latin: silent h, ll→y→i, ph→f, qu/c/q→k, z→s,
//    v→b, w→u, ß→ss; Greek: ει/οι/υι/η/υ→ι, ω→ο, αι→ε, ου→u, final ς→σ),
//    doubled letters collapsed.
// 2. Keys shorter than 3 letters never match; 3-letter keys only on identical
//    keys, word for word (so "Ola" counts for "Hola" through the silent-h
//    rule, but "Ho la" does not).
// 3. Otherwise normalized Damerau-Levenshtein similarity ≥ 0.75 over windows
//    of 1..n+1 learner tokens, with the same first letter and a window length
//    within ±40% of the expression's (so "Holanda" never matches "Hola").
// 4. Cards already matched exactly claim their words first; competing cards
//    take windows by highest similarity and never share a window.
// 5. Wrong-script transcripts: a card with a romanized `reading` (Greek,
//    Hindi, Japanese, Korean) also matches that reading under the same Latin
//    rules, so «Με λένε Μαρία» transcribed as "Me lene Maria" or नमस्ते as
//    "Namaste" still counts. Always 'close', even when identical: the
//    transcript did not show the expression in its own script. A name card's
//    reading also yields its frame without the placeholder name ("Me léne"),
//    the longest run on either side of the name, if it has two words or more.

export type MatchKind = 'exact' | 'close';

export const CLOSE_MATCH = { minKey: 3, exactOnlyBelow: 4, similarity: 0.75, lengthTolerance: 0.4 } as const;

const GREEK = /\p{Script=Greek}/u;

function phoneticKey(folded: string): string {
  const key = GREEK.test(folded)
    ? folded.replace(/ς/g, 'σ').replace(/ει|οι|υι/g, 'ι').replace(/[ηυ]/g, 'ι').replace(/ω/g, 'ο').replace(/αι/g, 'ε').replace(/ου/g, 'u')
    : folded.replace(/ph/g, 'f').replace(/ll/g, 'y').replace(/h/g, '').replace(/qu/g, 'k').replace(/[cq]/g, 'k')
      .replace(/z/g, 's').replace(/v/g, 'b').replace(/y/g, 'i').replace(/w/g, 'u').replace(/ß/g, 'ss');
  return key.replace(/(.)\1+/gu, '$1');
}

/** Normalized Damerau-Levenshtein (optimal string alignment) similarity over code points. */
function similarity(a: string[], b: string[]): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
    }
  }
  return 1 - rows[a.length][b.length] / Math.max(a.length, b.length, 1);
}

interface CloseForm {
  key: string[];
  tokens: number;
}

/** Near-miss forms of a term (its text and accept forms), only for Latin/Greek tokens-mode expressions. */
function closeForms(term: Pick<Term, 'text' | 'accept'>, locale: string): CloseForm[] {
  return [term.text, ...(term.accept ?? [])].flatMap((text) => {
    if (modeOf(text) !== 'tokens' || !isFoldable(text)) return [];
    const folded = foldTokens(tokenize(text, locale));
    const key = [...phoneticKey(folded.join(''))];
    return key.length >= CLOSE_MATCH.minKey ? [{ key, tokens: folded.length }] : [];
  });
}

/**
 * Near-miss forms from a card's romanized reading (rule 5). Only for cards
 * whose own text is not in Latin letters, so a Latin-script card never gains
 * a second form.
 */
function readingForms(term: Pick<Term, 'text' | 'reading' | 'nameSlot'>, locale: string): CloseForm[] {
  const { reading, nameSlot } = term;
  if (!reading || isLatin(term.text)) return [];
  const texts = [reading];
  const name = nameSlot?.reading;
  if (name && reading.includes(name)) {
    const sides = reading.split(name).map((side) => side.trim()).filter(Boolean);
    const longest = [...sides].sort((a, b) => tokenize(b, locale).length - tokenize(a, locale).length)[0];
    // A one-word frame ("desu") would match ordinary sentences; keep two words or more.
    if (longest && tokenize(longest, locale).length >= 2) texts.push(longest);
  }
  return texts.flatMap((text) => closeForms({ text }, locale));
}

const LATIN_LETTER = /\p{Script=Latin}/u;
function isLatin(text: string): boolean {
  const letters = text.match(/\p{L}/gu) ?? [];
  return letters.length > 0 && letters.every((letter) => LATIN_LETTER.test(letter));
}

/** Best close window of `form` among usable learner tokens. */
function closeWindows(form: CloseForm, tokens: (string | null)[]): { score: number; start: number; end: number }[] {
  const found: { score: number; start: number; end: number }[] = [];
  const size = form.key.length;
  // Short expressions only compare word for word, so two short words never fuse into one ("Ho la" is not "Hola").
  const short = size < CLOSE_MATCH.exactOnlyBelow;
  for (let width = short ? form.tokens : 1; width <= (short ? form.tokens : form.tokens + 1); width++) {
    for (let start = 0; start + width <= tokens.length; start++) {
      const window = tokens.slice(start, start + width);
      if (window.some((token) => token === null)) continue;
      const key = [...phoneticKey((window as string[]).join(''))];
      if (key[0] !== form.key[0] || Math.abs(key.length - size) > CLOSE_MATCH.lengthTolerance * size) continue;
      const score = similarity(form.key, key);
      const enough = size < CLOSE_MATCH.exactOnlyBelow ? score === 1 : score >= CLOSE_MATCH.similarity;
      if (enough) found.push({ score, start, end: start + width });
    }
  }
  return found;
}

/** Hide whole learner tokens (by index) in both haystack forms. */
function maskTokens(hay: Haystack, ranges: readonly [number, number][]): Haystack {
  const count = hay.folded.trim().split(' ').filter(Boolean).length;
  const apply = (str: string) => {
    const tokens = str.trim().split(' ').filter(Boolean);
    if (tokens.length !== count) return str;
    for (const [start, end] of ranges) for (let index = start; index < end; index++) tokens[index] = MASK.repeat(tokens[index].length);
    return join(tokens);
  };
  return { exact: apply(hay.exact), folded: apply(hay.folded) };
}

const usableTokens = (hay: Haystack) => hay.folded.trim().split(' ').filter(Boolean).map((token) => (token.includes(MASK) ? null : token));

/** Greedy near-miss assignment: highest similarity first, one window per card, windows never shared. */
function assignClose(forms: CloseForm[][], result: (MatchKind | null)[], tokens: (string | null)[]): [number, number][] {
  const options = forms.flatMap((list, index) => (result[index] ? [] : list.flatMap((form) => closeWindows(form, tokens).map((window) => ({ index, ...window })))));
  // Equal scores: the longer window wins, so a whole phrase beats a shorter form inside it.
  options.sort((a, b) => b.score - a.score || (b.end - b.start) - (a.end - a.start) || a.index - b.index || a.start - b.start);
  const taken: [number, number][] = [];
  for (const option of options) {
    if (result[option.index] || taken.some(([start, end]) => option.start < end && start < option.end)) continue;
    result[option.index] = 'close';
    taken.push([option.start, option.end]);
  }
  return taken;
}

/**
 * Matcher for completed LEARNER turns. Order:
 * 1. a card's own text, exactly;
 * 2. a card's own text, near-miss (Latin/Greek), or its romanized reading
 *    (always 'close'), on words not already claimed;
 * 3. an `accept` form, exactly, outside every claimed expression;
 * 4. an `accept` form, near-miss, on the words still free.
 * Returns per term 'exact', 'close' or null.
 */
export function createLearnerMatcher(terms: readonly Term[], locale: string): (transcript: string) => (MatchKind | null)[] {
  const prepared = prepareTerms(terms, locale);
  const ownForms = terms.map((term) => [...closeForms({ text: term.text }, locale), ...readingForms(term, locale)]);
  const acceptForms = terms.map((term) => (term.accept ?? []).flatMap((text) => closeForms({ text }, locale)));
  const anyClose = ownForms.some((list) => list.length) || acceptForms.some((list) => list.length);
  return (transcript) => {
    const hay = haystack(transcript, locale);
    const result: (MatchKind | null)[] = prepared.map(({ own }) => (matches(hay, own) ? 'exact' : null));
    // Every card's own expression claims its words.
    let claimed = prepared.reduce((acc, term) => mask(acc, term.own), hay);
    if (anyClose && !result.every(Boolean)) claimed = maskTokens(claimed, assignClose(ownForms, result, usableTokens(claimed)));
    prepared.forEach((term, index) => {
      if (result[index]) return;
      const form = term.accept.find((entry) => matches(claimed, entry)) ?? term.frames.find((frame) => matchesFrame(claimed, frame));
      if (form) result[index] = 'exact';
    });
    if (anyClose && !result.every(Boolean)) {
      prepared.forEach((term, index) => {
        if (result[index] !== 'exact') return;
        for (const form of term.accept) claimed = mask(claimed, form);
        for (const frame of term.frames) claimed = maskFrame(claimed, frame);
      });
      assignClose(acceptForms, result, usableTokens(claimed));
    }
    return result;
  };
}

/** How much of a card's expression the given (possibly partial) transcript text has reached so far. Visual only — never earns anything. */
export interface TermFollow {
  /** Display segments of `term.text` in order; joined, they reproduce `term.text` exactly. */
  segments: { text: string; reached: boolean }[];
  reachedCount: number;
  total: number;
  /** The whole expression (or an `accept` form, followed by more speech for a name frame) is in the text. */
  complete: boolean;
}

interface FollowShape {
  mode: Mode;
  /** Display text of each segment. */
  display: string[];
  /** Matching keys per segment: tokens (tokens mode) or one compact string (other modes). */
  keys: string[][];
  foldedKeys: string[][] | null;
}

const followCache = new Map<string, FollowShape>();
const WORD_RUN = /[\p{L}\p{M}\p{N}\u093C\u200C\u200D\u00AD]+/gu;

/** Split display text into segments: words (tokens mode), eojeol (Hangul) or Intl.Segmenter words (Han/Kana). */
function followShape(text: string, locale: string): FollowShape {
  const cacheKey = `${locale}\u0001${text}`;
  const cached = followCache.get(cacheKey);
  if (cached) return cached;
  const mode = modeOf(text);
  const pieces: { text: string; word: boolean }[] = [];
  if (mode === 'tokens') {
    let last = 0;
    for (const run of text.matchAll(WORD_RUN)) {
      if (run.index! > last) pieces.push({ text: text.slice(last, run.index), word: false });
      pieces.push({ text: run[0], word: tokenize(run[0], locale).length > 0 });
      last = run.index! + run[0].length;
    }
    if (last < text.length) pieces.push({ text: text.slice(last), word: false });
  } else if (mode === 'left-boundary') {
    for (const part of text.split(/(\s+)/)) if (part) pieces.push({ text: part, word: tokenize(part, locale).length > 0 });
  } else {
    for (const part of new Intl.Segmenter(locale, { granularity: 'word' }).segment(text)) {
      pieces.push({ text: part.segment, word: tokenize(part.segment, locale).length > 0 });
    }
  }
  // Attach non-word pieces (spaces, punctuation) to the previous word, or to the first word when leading.
  const display: string[] = [];
  let leading = '';
  for (const piece of pieces) {
    if (piece.word) { display.push(leading + piece.text); leading = ''; }
    else if (display.length) display[display.length - 1] += piece.text;
    else leading += piece.text;
  }
  if (leading) {
    if (display.length) display[display.length - 1] += leading;
    else display.push(leading);
  }
  const keys = display.map((segment) => (mode === 'tokens' ? tokenize(segment, locale) : [tokenize(segment, locale).join('')]));
  const shape = { mode, display, keys, foldedKeys: isFoldable(text) ? keys.map(foldTokens) : null };
  followCache.set(cacheKey, shape);
  return shape;
}

/**
 * Longest k < segment count such that the first k segments end the transcript
 * under the script rule, optionally followed by the beginning of segment k+1
 * (a word still arriving, such as "Mucho gu").
 */
function prefixAtEnd(shape: FollowShape, tokens: string[], folded: string[]): number {
  const fits = (keys: string[][], hay: string[], k: number): boolean => {
    const needle = keys.slice(0, k).flat();
    if (needle.length === 0) return false;
    const next = keys[k] ?? [];
    if (shape.mode === 'tokens') {
      const nextWord = next[0] ?? '';
      const endsWithRun = (run: string[]) => run.length <= hay.length && hay.slice(hay.length - run.length).every((token, index) => token === run[index]);
      if (endsWithRun(needle)) return true;
      const last = hay[hay.length - 1];
      return !!last && last.length < nextWord.length && nextWord.startsWith(last) && endsWithRun([...needle, last]);
    }
    const compact = hay.join('');
    const head = needle.join('');
    const nextText = next.join('');
    for (let extra = nextText.length - 1; extra >= 0; extra--) {
      const target = head + nextText.slice(0, extra);
      if (!compact.endsWith(target)) continue;
      if (shape.mode === 'substring') return true;
      // Hangul: the run must start at a word boundary.
      let at = compact.length - target.length;
      for (const token of hay) { if (at <= 0) break; at -= token.length; }
      if (at === 0) return true;
    }
    return false;
  };
  for (let k = shape.display.length - 1; k >= 1; k--) {
    if (fits(shape.keys, tokens, k) || (shape.foldedKeys !== null && fits(shape.foldedKeys, folded, k))) return k;
  }
  return 0;
}

/** Whether `form` is a trailing part of the card's expression (a frame after the name, such as に住んでいます). */
function isTrailingFrame(form: Candidate, own: Candidate): boolean {
  if (own.mode === 'tokens') {
    const offset = own.exact.length - form.exact.length;
    return offset > 0 && form.exact.every((token, index) => own.exact[offset + index] === token);
  }
  return own.exact.join('').endsWith(form.exact.join('')) && form.exact.join('') !== own.exact.join('');
}

/** Whether `form` (an accept frame) is a leading part of `text`, so it can end a partial transcript. */
function isLeadingFrame(form: Candidate, own: Candidate): boolean {
  if (own.mode === 'tokens') return form.exact.length < own.exact.length && form.exact.every((token, index) => own.exact[index] === token);
  return own.exact.join('').startsWith(form.exact.join('')) && form.exact.join('') !== own.exact.join('');
}

function endsWithCandidate(tokens: string[], folded: string[], form: Candidate): boolean {
  const hay = { exact: join(tokens), folded: join(folded) };
  const atEnd = (str: string, needle: string[]) => {
    const ranges = findRanges(str, form.mode, needle);
    return ranges.some(([, end]) => str.slice(end).trim() === '');
  };
  return atEnd(hay.exact, form.exact) || (form.folded !== null && atEnd(hay.folded, form.folded));
}

/**
 * Karaoke-style follow-along for one card. "Reached" is the longest leading
 * part of the expression that ends the given text (the speaker is partway
 * through it); a start in the middle of the expression lights nothing. If the
 * whole expression is in the text, every segment is reached. Accept forms
 * count the same way; a name frame ("Me llamo") lights its own words, and once
 * the text continues past it the whole card is reached. Uses the matcher's
 * normalization and script rules. Safe to call on every transcript update.
 */
export function getTermFollow(term: Pick<Term, 'text' | 'accept' | 'nameSlot'> & { reading?: string }, text: string, locale: string, options: { completedLearnerTurn?: boolean } = {}): TermFollow {
  const shape = followShape(term.text, locale);
  const total = shape.display.length;
  const tokens = tokenize(text, locale);
  const folded = foldTokens(tokens);
  const own = candidate(term.text, locale);
  const hay = { exact: join(tokens), folded: join(folded) };
  let complete = matches(hay, own);
  let reached = complete ? total : prefixAtEnd(shape, tokens, folded);
  for (const entry of term.accept ?? []) {
    if (complete) break;
    const form = candidate(entry, locale);
    if (form.exact.length === 0) continue;
    // A leading frame ("Me llamo" of "Me llamo Alex") is followed through the card's own prefix above.
    const leading = isLeadingFrame(form, own);
    if (matches(hay, form)) {
      if (leading && endsWithCandidate(tokens, folded, form)) reached = Math.max(reached, leadingSegments(shape, form));
      else { complete = true; reached = total; }
    } else if (!leading && !isTrailingFrame(form, own)) {
      // Partway through a spelling variant: map its progress onto the card's segments.
      const formShape = followShape(entry, locale);
      const k = prefixAtEnd(formShape, tokens, folded);
      if (k > 0) reached = Math.max(reached, Math.min(total - 1, Math.floor((k * total) / formShape.display.length)));
    }
  }
  // A name frame (アレックスです with another name) completes the card.
  if (!complete && prepareFrames(term as Term, locale).some((frame) => matchesFrame(hay, frame))) {
    complete = true;
    reached = total;
  }
  // A completed learner turn may complete the card through a near-miss (never streaming text).
  if (!complete && options.completedLearnerTurn && expressionInTranscript(term, text, locale, { completedLearnerTurn: true })) {
    complete = true;
    reached = total;
  }
  const segments = shape.display.map((segment, index) => ({ text: segment, reached: index < reached }));
  return { segments, reachedCount: reached, total, complete };
}

/** How many of the card's display segments a leading frame covers. */
function leadingSegments(shape: FollowShape, form: Candidate): number {
  const target = form.mode === 'tokens' ? form.exact.length : form.exact.join('').length;
  let covered = 0;
  for (let index = 0; index < shape.keys.length; index++) {
    covered += form.mode === 'tokens' ? shape.keys[index].length : shape.keys[index].join('').length;
    if (covered >= target) return Math.min(index + 1, shape.keys.length - 1);
  }
  return shape.keys.length - 1;
}

/** The '…' placeholder and blank text are not turns. */
export const isPlaceholderText = (text: string) => !text.trim() || text.trim() === '…';

export function getLessonProgress({ selection, messages }: LessonSegment): LessonProgress {
  const lesson = getLesson(selection);
  const match = createTermMatcher(lesson.vocabulary, selection.language);
  const matchLearner = createLearnerMatcher(lesson.vocabulary, selection.language);
  const modeled = lesson.vocabulary.map(() => false);
  const produced = lesson.vocabulary.map(() => false);
  const learnerTurns: string[] = [];
  for (const message of messages) {
    if (isPlaceholderText(message.text)) continue;
    const text = message.text.trim();
    if (message.role === 'agent') {
      // The coach may be mid-sentence; modeling marks may use the partial text.
      match(text).forEach((found, index) => { if (found) modeled[index] = true; });
    } else if (message.role === 'user' && !message.streaming) {
      // Only completed learner turns count, so a partial transcript can never
      // mark a card that the final text would unmark.
      learnerTurns.push(text);
      matchLearner(text).forEach((found, index) => { if (found) produced[index] = true; });
    }
  }
  const cards = lesson.vocabulary.map((term, index) => ({ ...term, modeled: modeled[index], produced: produced[index] }));
  return { selection, lesson, cards, learnerTurns };
}

/** Progress for every lesson practiced in a session, merging repeat visits to the same lesson. */
export function getSessionProgress(segments: LessonSegment[]): LessonProgress[] {
  const merged = new Map<string, LessonSegment>();
  for (const segment of segments) {
    const key = `${segment.selection.language}:${segment.selection.level}:${segment.selection.lessonId}`;
    const existing = merged.get(key);
    merged.set(key, existing ? { ...existing, messages: [...existing.messages, ...segment.messages] } : segment);
  }
  return Array.from(merged.values(), getLessonProgress);
}
