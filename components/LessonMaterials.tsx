import { Check, CircleDashed, MessageCircle } from 'lucide-react';
import {
  getPracticeLanguage,
  type Lesson,
  type PracticeLanguage,
  type Term,
} from '@/lib/lessons';
import { toneOf } from './lesson-ui';

/** Native text with `lang`, an optional reading aid and the English meaning. */
export function TermText({
  term,
  language,
  size = 'md',
  english = true,
}: {
  term: Term;
  language: PracticeLanguage;
  size?: 'sm' | 'md' | 'lg';
  english?: boolean;
}) {
  return (
    <span className="term" data-size={size}>
      <span className="term-text" lang={language}>
        {term.text}
      </span>
      {term.reading ? (
        <span className="term-reading" lang={`${language}-Latn`}>
          {term.reading}
        </span>
      ) : null}
      {english ? (
        <span className="term-english" lang="en">
          {term.english}
        </span>
      ) : null}
    </span>
  );
}

/** Names the reading aid in one line; the convention sits behind a disclosure. */
export function ReadingConvention({ language }: { language: PracticeLanguage }) {
  const aid = getPracticeLanguage(language).readingAid;
  if (!aid) return null;
  return (
    <details className="convention">
      <summary>
        <span className="convention-name">Reading aid: {aid.name}</span>
        <span className="convention-link">How it’s written</span>
      </summary>
      <p>{aid.convention}</p>
    </details>
  );
}

export function Objectives({ lesson }: { lesson: Lesson }) {
  return (
    <ul className="objectives">
      {lesson.objectives.map((objective) => (
        <li key={objective}>
          <Check aria-hidden="true" />
          <span>{objective}</span>
        </li>
      ))}
    </ul>
  );
}

export function MiniCards({ lesson, language }: { lesson: Lesson; language: PracticeLanguage }) {
  return (
    <ol className="mini-cards">
      {lesson.vocabulary.map((term, index) => (
        <li key={term.text} className="mini-card" data-tone={toneOf(index)}>
          <TermText term={term} language={language} size="sm" />
        </li>
      ))}
    </ol>
  );
}

export function GrammarPoint({ lesson, language }: { lesson: Lesson; language: PracticeLanguage }) {
  return (
    <section className="note-block" aria-labelledby={`grammar-${lesson.id}`}>
      <h3 className="note-title" id={`grammar-${lesson.id}`}>
        Grammar
      </h3>
      <p className="note-point">{lesson.grammar.point}</p>
      <p className="note-prose">{lesson.grammar.explanation}</p>
      <div className="note-example">
        <TermText term={lesson.grammar.example} language={language} />
      </div>
    </section>
  );
}

export function ModelDialogue({ lesson, language }: { lesson: Lesson; language: PracticeLanguage }) {
  return (
    <section className="note-block" aria-labelledby={`dialogue-${lesson.id}`}>
      <h3 className="note-title" id={`dialogue-${lesson.id}`}>
        Model dialogue
      </h3>
      <ol className="dialogue">
        {lesson.dialogue.map((line, index) => (
          <li key={index} data-speaker={line.speaker}>
            <span className="dialogue-speaker">
              <MessageCircle aria-hidden="true" />
              {line.speaker === 'coach' ? 'Coach' : 'You'}
            </span>
            <TermText term={line} language={language} />
          </li>
        ))}
      </ol>
    </section>
  );
}

export function ErrorFixtures({ lesson, language }: { lesson: Lesson; language: PracticeLanguage }) {
  return (
    <section className="note-block" aria-labelledby={`fixtures-${lesson.id}`}>
      <h3 className="note-title" id={`fixtures-${lesson.id}`}>
        Common mistakes
      </h3>
      <p className="note-caveat">Teaching examples, not things you said.</p>
      <ul className="fixtures">
        {lesson.errors.map((error) => (
          <li key={error.learner}>
            <p className="fixture-row" data-kind="wrong">
              <CircleDashed aria-hidden="true" />
              <span className="fixture-tag">Not quite</span>
              <span lang={language}>{error.learner}</span>
            </p>
            <p className="fixture-row" data-kind="right">
              <Check aria-hidden="true" />
              <span className="fixture-tag">Say</span>
              <span lang={language}>{error.corrected}</span>
            </p>
            {error.reading ? (
              <p className="term-reading fixture-reading" lang={`${language}-Latn`}>
                {error.reading}
              </p>
            ) : null}
            <p className="note-prose">{error.explanation}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
