'use client';

import { useId, useState } from 'react';
import { ChevronLeft, ChevronRight, Clapperboard, Info, RefreshCw, Target, Undo2 } from 'lucide-react';
import { Button } from './ui/button';
import {
  getLesson,
  getPracticeLanguage,
  getUnits,
  isLessonId,
  type LessonId,
  type LessonSelection,
  type SessionMode,
} from '@/lib/lessons';

/** Previous/next plus any lesson. Language and level are fixed for the session. */
function LessonSwitcher({
  selection,
  disabled,
  onSwitch,
}: {
  selection: LessonSelection;
  disabled: boolean;
  onSwitch: (lessonId: LessonId) => void;
}) {
  const lesson = getLesson(selection);
  const [choice, setChoice] = useState<LessonId>(selection.lessonId);
  const [lastSeen, setLastSeen] = useState(selection.lessonId);
  const id = useId();
  // Keep the picker on the lesson that is actually running.
  if (lastSeen !== selection.lessonId) {
    setLastSeen(selection.lessonId);
    setChoice(selection.lessonId);
  }
  const units = getUnits(selection.level);
  return (
    <div className="switcher" role="group" aria-label="Change lesson">
      <Button
        variant="outline"
        size="icon"
        aria-label="Previous lesson"
        title={lesson.previous ? `Previous: ${lesson.previous.title}` : 'This is the first lesson'}
        disabled={disabled || !lesson.previous}
        onClick={() => lesson.previous && onSwitch(lesson.previous.id)}
      >
        <ChevronLeft />
      </Button>
      <label htmlFor={id} className="sr-only">
        Choose another lesson
      </label>
      <select
        id={id}
        className="lesson-select"
        value={choice}
        disabled={disabled}
        onChange={({ target: { value } }) => {
          if (isLessonId(value)) setChoice(value);
        }}
      >
        {units.map((unit, unitIndex) => (
          <optgroup key={unit.id} label={`Unit ${unitIndex + 1} · ${unit.title}`}>
            {unit.lessons.map((outline) => (
              <option key={outline.id} value={outline.id}>
                {outline.title}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {choice !== selection.lessonId ? (
        <Button size="sm" className="switch-confirm" disabled={disabled} onClick={() => onSwitch(choice)}>
          Switch lesson
        </Button>
      ) : null}
      <Button
        variant="outline"
        size="icon"
        aria-label="Next lesson"
        title={lesson.next ? `Next: ${lesson.next.title}` : 'This is the last lesson'}
        disabled={disabled || !lesson.next}
        onClick={() => lesson.next && onSwitch(lesson.next.id)}
      >
        <ChevronRight />
      </Button>
    </div>
  );
}

/** In-session top strip: language, lesson, goals, countdown slot and lesson switching. */
export function LessonBar({
  selection,
  switching,
  disabled,
  onSwitch,
  onMetaSlot,
  mode = 'practice',
  onBackToPractice,
  reviewCue = false,
}: {
  selection: LessonSelection;
  switching: boolean;
  disabled: boolean;
  onSwitch: (lessonId: LessonId) => void;
  mode?: SessionMode;
  /** Scene mode only: restart the coach in practice mode. */
  onBackToPractice?: () => void;
  /** The coach was given words said in earlier sessions to warm up with. */
  reviewCue?: boolean;
  /** Receives the element where the countdown and connection status render. */
  onMetaSlot?: (element: HTMLElement | null) => void;
}) {
  const pack = getPracticeLanguage(selection.language);
  const lesson = getLesson(selection);
  return (
    <section className="lesson-bar" aria-label="Current lesson">
      <div className="bar-lesson">
        <span className="bar-lang" lang={pack.id} title="Language and level are fixed for this session. End it to change them.">
          {pack.nativeName}
        </span>
        <div className="bar-titles">
          <p className="bar-unit">
            <span className="sr-only">{pack.name}, </span>
            {mode === 'scene' ? (
              <>
                <span className="scene-chip">
                  <Clapperboard aria-hidden="true" /> Scene
                </span>
                You’re talking with {lesson.role}
              </>
            ) : (
              <>
                {lesson.level.title} · {lesson.unit.title}
              </>
            )}
          </p>
          <h2 className="bar-title">{lesson.title}</h2>
        </div>
      </div>
      <ul className="bar-goals" aria-label="Lesson goals">
        {reviewCue && mode === 'practice' ? (
          <li className="warmup-chip" title="Your coach will ask you to recall one of them">
            <RefreshCw aria-hidden="true" />
            Warm-up: words you’ve said before
          </li>
        ) : null}
        {lesson.objectives.map((objective) => (
          <li key={objective} title={objective}>
            <Target aria-hidden="true" />
            {objective}
          </li>
        ))}
      </ul>
      <div className="bar-side">
        <div className="bar-meta" ref={onMetaSlot} />
        {mode === 'scene' && onBackToPractice ? (
          <Button variant="outline" size="sm" className="back-practice" disabled={disabled || switching} onClick={onBackToPractice}>
            <Undo2 data-icon="inline-start" />
            Back to practice
          </Button>
        ) : null}
        <LessonSwitcher selection={selection} disabled={disabled || switching} onSwitch={onSwitch} />
      </div>
      <p className="bar-note">
        <Info aria-hidden="true" />
        Your coach follows the lesson on screen. Switch here, not by voice.
      </p>
    </section>
  );
}
