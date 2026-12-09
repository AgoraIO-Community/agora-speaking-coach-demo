'use client';

import { createContext, Fragment, useContext, type ReactNode } from 'react';
import {
  getLesson,
  LESSON_IDS,
  type LessonSelection,
  type PracticeLanguage,
  type Term,
} from '@/lib/lessons';

/** Accent rotation for tiles and cards: chosen by position, never by language. */
export const TONES = 5;
/** Eight distinct language accents; vocabulary cards keep their separate rotation. */
export function languageToneOf(index: number): string {
  return String(((index % 8) + 8) % 8);
}

export function toneOf(index: number): string {
  return String(((index % TONES) + TONES) % TONES);
}

/** A language's own "hello": the first expression of its first lesson. */
export function getHello(language: PracticeLanguage, level: LessonSelection['level']): Term {
  return getLesson({ language, level, lessonId: LESSON_IDS[0] }).vocabulary[0];
}

/** The lesson on screen, so the transcript can highlight its target expressions. */
export const LessonTermsContext = createContext<{ language: PracticeLanguage; terms: readonly Term[] } | null>(null);

/** Where the session meta (countdown + connection) is rendered: a slot in the lesson bar. */
export const SessionMetaSlotContext = createContext<HTMLElement | null>(null);

function escape(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Mirror lib/progress.ts loosely: ignore case, edge punctuation, spacing and the Devanagari nukta.
function termPattern(text: string): string | null {
  const core = text.normalize('NFC').replace(/^[\p{P}\s]+|[\p{P}\s]+$/gu, '');
  if (core.length < 2) return null;
  return core
    .split(/\s+/)
    .map((part) => escape(part).replace(/़/g, '़?'))
    .join('[\\s\\p{P}]*');
}

/** Wraps any of the given lesson expressions found in `text` in a highlight pill. */
export function HighlightedText({
  text,
  terms,
  language,
}: {
  text: string;
  terms: readonly Term[];
  language: PracticeLanguage;
}): ReactNode {
  const patterns = terms
    .map((term) => termPattern(term.text))
    .filter((pattern): pattern is string => !!pattern)
    .sort((a, b) => b.length - a.length);
  if (!patterns.length || !text) return text;
  const regex = new RegExp(`(${patterns.join('|')})`, 'giu');
  const parts = text.normalize('NFC').split(regex);
  return parts.map((part, index) =>
    index % 2 === 1 ? (
      <mark key={index} className="term-pill" lang={language}>
        {part}
      </mark>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  );
}

export function useLessonTerms() {
  return useContext(LessonTermsContext);
}
