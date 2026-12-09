'use client';

import { Check, ChevronLeft, ChevronRight, Info, Loader2, Mic } from 'lucide-react';
import { Button } from './ui/button';
import { Alert, AlertDescription } from './ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { CoachOrb } from './CoachStage';
import {
  ErrorFixtures,
  GrammarPoint,
  MiniCards,
  ModelDialogue,
  Objectives,
  ReadingConvention,
} from './LessonMaterials';
import { getHello, toneOf } from './lesson-ui';
import { LEARNER_NAME_MAX, normalizeLearnerName, personalizeTerms } from '@/lib/learner-name';
import { EMPTY_HISTORY, type LocalHistory } from '@/lib/history';
import type { ScenarioPresentation } from '@/lib/presentation';
import {
  LEVELS,
  getLesson,
  getUnits,
  lessonKey,
  isPracticeLanguage,
  DISPLAY_LANGUAGES,
  type LessonSelection,
} from '@/lib/lessons';

/** Decorative "hello" in every language, drifting behind the landing view. */
function HelloCloud({ level }: { level: LessonSelection['level'] }) {
  return (
    <div className="hello-cloud" aria-hidden="true">
      {DISPLAY_LANGUAGES.map(({ id }, index) => (
        <span key={id} lang={id} className="hello-float" data-slot-index={index % 8} data-tone={toneOf(index)}>
          {getHello(id, level).text}
        </span>
      ))}
    </div>
  );
}

function LanguageTiles({
  selection,
  disabled,
  onChange,
  extras,
}: {
  selection: LessonSelection;
  disabled: boolean;
  onChange: (selection: LessonSelection) => void;
  extras?: React.ReactNode;
}) {
  return (
    <section className="panel lang-panel" aria-labelledby="lang-heading">
      <div className="panel-head">
        <h2 id="lang-heading" className="panel-title">
          Pick your language
        </h2>
        <p className="panel-sub">Your coach explains everything in English.</p>
      </div>
      <fieldset className="lang-grid" disabled={disabled}>
        <legend className="sr-only">Practice language</legend>
        {DISPLAY_LANGUAGES.map(({ id, name, nativeName }, index) => {
          const hello = getHello(id, selection.level);
          const checked = selection.language === id;
          return (
            <label key={id} className="lang-tile" data-tone={toneOf(index)} data-checked={checked}>
              <input
                type="radio"
                name="practice-language"
                className="visually-hidden-input"
                value={id}
                checked={checked}
                onChange={({ target: { value } }) => {
                  if (isPracticeLanguage(value)) onChange({ ...selection, language: value });
                }}
              />
              <span className="lang-hello" lang={id}>
                {hello.text}
              </span>
              <span className="lang-native" lang={id}>
                {nativeName}
              </span>
              <span className="lang-english">{name}</span>
            </label>
          );
        })}
      </fieldset>
      {extras ? <div className="panel-extras">{extras}</div> : null}
    </section>
  );
}

function LessonPath({
  selection, disabled, onChange, history,
}: {
  selection: LessonSelection;
  disabled: boolean;
  onChange: (selection: LessonSelection) => void;
  history: LocalHistory;
}) {
  const level = LEVELS.find(({ id }) => id === selection.level) ?? LEVELS[0];
  const nodes = getUnits(selection.level).flatMap((unit) => unit.lessons.map(({ id, title }) => ({ id, title })));
  const selectedIndex = nodes.findIndex((node) => node.id === selection.lessonId);
  const completed = nodes.map((node) =>
    (history.lessons[lessonKey({ ...selection, lessonId: node.id })]?.bestStars ?? 0) === 3,
  );
  const firstIncomplete = completed.findIndex((done) => !done);
  const frontier = firstIncomplete === -1 ? nodes.length : firstIncomplete;
  const select = (index: number) => {
    if (!disabled && nodes[index]) onChange({ ...selection, lessonId: nodes[index].id });
  };
  return (
    <div className="journey-header">
      <div className="panel-head panel-head-row">
        <p className="panel-title">Your journey</p>
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" className="level-chip" aria-describedby="level-alignment">
              {level.title}<Info aria-hidden="true" />
            </button>
          </TooltipTrigger>
          <TooltipContent className="level-tip">{level.alignment}</TooltipContent>
        </Tooltip>
        <span id="level-alignment" className="sr-only">{level.alignment}</span>
      </div>
      <div className="journey-navigation">
        <button type="button" className="journey-arrow" aria-label="Previous lesson"
          disabled={disabled || selectedIndex <= 0} onClick={() => select(selectedIndex - 1)}>
          <ChevronLeft aria-hidden="true" />
        </button>
        <fieldset className="journey-path" disabled={disabled}>
          <legend className="sr-only">Choose a lesson</legend>
          {nodes.map((node, index) => {
            const active = index === selectedIndex;
            const future = index > frontier && !completed[index];
            return (
              <div key={node.id} className="journey-step" data-tone={toneOf(index)}>
                {index > 0 ? (
                  <span className="journey-link" aria-hidden="true"
                    data-complete={index <= frontier}
                    data-highlight={index > frontier && index <= selectedIndex} />
                ) : null}
                <label className="journey-node" data-active={active} data-complete={completed[index]}
                  data-future={future} title={node.title}>
                  <input type="radio" name="lesson" className="visually-hidden-input" value={node.id}
                    checked={active} onChange={() => select(index)}
                    aria-label={`Lesson ${index + 1}: ${node.title}${completed[index] ? ', completed' : index === frontier ? ', up next' : ', not completed'}`} />
                  <span className="journey-dot" aria-hidden="true">
                    {completed[index] ? <Check /> : index + 1}
                  </span>
                </label>
              </div>
            );
          })}
        </fieldset>
        <button type="button" className="journey-arrow" aria-label="Next lesson"
          disabled={disabled || selectedIndex >= nodes.length - 1} onClick={() => select(selectedIndex + 1)}>
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
      <p className="journey-position" aria-live="polite">
        Lesson {selectedIndex + 1} of {nodes.length}
        <span aria-hidden="true"> · </span>
        {completed[selectedIndex] ? 'Completed' : selectedIndex > frontier ? 'Exploring ahead' : 'Up next'}
      </p>
    </div>
  );
}

function LessonPreview({ selection, learnerName }: { selection: LessonSelection; learnerName: string | null }) {
  const base = getLesson(selection);
  // Name cards show the learner’s name as typed in every language.
  const lesson = learnerName ? { ...base, vocabulary: personalizeTerms(base.vocabulary, learnerName) } : base;
  return (
    <div className="journey-content">
      <div className="panel-head">
        <p className="panel-eyebrow">{lesson.unit.title}</p>
        <h2 id="preview-heading" className="preview-title" aria-live="polite">
          {lesson.title}
        </h2>
      </div>
      <Tabs defaultValue="words" className="pill-tabs">
        <TabsList aria-label="Lesson preview">
          <TabsTrigger value="words">Words</TabsTrigger>
          <TabsTrigger value="goals">Goals</TabsTrigger>
          <TabsTrigger value="grammar">Grammar</TabsTrigger>
          <TabsTrigger value="dialogue">Dialogue</TabsTrigger>
          <TabsTrigger value="mistakes">Mistakes</TabsTrigger>
        </TabsList>
        <TabsContent value="words" className="scroll-pane journey-words">
          <ReadingConvention language={selection.language} />
          <MiniCards lesson={lesson} language={selection.language} />
        </TabsContent>
        <TabsContent value="goals" className="scroll-pane">
          <Objectives lesson={lesson} />
          <p className="setting-line">
            <strong>Setting</strong> {lesson.setting}
          </p>
        </TabsContent>
        <TabsContent value="grammar" className="scroll-pane">
          <GrammarPoint lesson={lesson} language={selection.language} />
        </TabsContent>
        <TabsContent value="dialogue" className="scroll-pane">
          <ModelDialogue lesson={lesson} language={selection.language} />
        </TabsContent>
        <TabsContent value="mistakes" className="scroll-pane">
          <ErrorFixtures lesson={lesson} language={selection.language} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/** Landing: language tiles, the idle coach with a hello and Start, and the lesson path with a preview. */
export function LessonSetup({
  scenario,
  isLoading,
  error,
  selection,
  onSelectionChange,
  onStart,
  extras,
  renderNodeMeta,
  history = EMPTY_HISTORY,
  learnerName,
  onLearnerNameChange,
}: {
  scenario: ScenarioPresentation;
  isLoading: boolean;
  error: string | null;
  selection: LessonSelection;
  onSelectionChange: (selection: LessonSelection) => void;
  onStart: () => void;
  /** Optional slot under the language tiles (e.g. a practice calendar or badge shelf). */
  extras?: React.ReactNode;
  renderNodeMeta?: (lessonId: string) => React.ReactNode;
  history?: LocalHistory;
  /** The name as typed (optional); saved in this browser by the caller. */
  learnerName: string;
  onLearnerNameChange: (name: string) => void;
}) {
  const lesson = getLesson(selection);
  const hello = getHello(selection.language, selection.level);
  const name = normalizeLearnerName(learnerName);
  return (
    <div className="landing">
      <HelloCloud level={selection.level} />
      <LanguageTiles selection={selection} disabled={isLoading} onChange={onSelectionChange} extras={extras} />
      <section className="landing-stage" aria-labelledby="start-heading">
        <h2 id="start-heading" className="landing-intro">
          Say it out loud. <span>Your coach is listening.</span>
        </h2>
        <div className="landing-orb">
          <CoachOrb activity={{ state: isLoading ? 'connecting' : 'idle', micEnabled: false }} size="landing" />
          <p className="hello-bubble" key={selection.language}>
            <span className="hello-native" lang={selection.language}>
              {hello.text}!
            </span>
            {hello.reading ? (
              <span className="hello-reading" lang={`${selection.language}-Latn`}>
                {hello.reading}
              </span>
            ) : null}
            <span className="hello-english">{hello.english}</span>
          </p>
          {/* The learner's reply bubble: an optional name, positioned over the orb so the stage never grows. */}
          <label className="name-bubble" data-filled={!!name}>
            <span className="name-bubble-label">Call me</span>
            <input
              className="name-bubble-input"
              type="text"
              value={learnerName}
              placeholder="your name"
              maxLength={LEARNER_NAME_MAX}
              autoComplete="given-name"
              autoCapitalize="words"
              spellCheck={false}
              enterKeyHint="done"
              disabled={isLoading}
              aria-describedby="name-bubble-hint"
              onChange={({ target: { value } }) => onLearnerNameChange(value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur();
              }}
            />
          </label>
          <span id="name-bubble-hint" className="sr-only">
            Optional: what your coach should call you. Leave it empty and your coach will ask. Saved in this browser
            only.
          </span>
        </div>
        <div className="start-block">
          <Button
            size="lg"
            className="start-button"
            disabled={isLoading}
            aria-busy={isLoading}
            onClick={onStart}
          >
            {isLoading ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Mic data-icon="inline-start" />}
            {isLoading ? 'Connecting…' : scenario.startLabel}
          </Button>
          <p className="start-note">
            Asks for your microphone. Your coach teaches “{lesson.title}”.
          </p>
          {error ? (
            <Alert variant="destructive" className="start-error">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
        </div>
      </section>
      <section className="panel journey-panel" aria-labelledby="preview-heading">
        <LessonPath selection={selection} disabled={isLoading} onChange={onSelectionChange} history={history} />
        {renderNodeMeta ? <div className="journey-meta">{renderNodeMeta(selection.lessonId)}</div> : null}
        <LessonPreview selection={selection} learnerName={name} />
      </section>
    </div>
  );
}
