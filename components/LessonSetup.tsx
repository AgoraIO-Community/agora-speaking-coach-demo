'use client';

import { useState } from 'react';

import { ArrowRight, AudioLines, BookOpen, Check, ChevronLeft, ChevronRight, Globe2, Info, Loader2, MessageCircle, Mic, Route, Trophy } from 'lucide-react';
import { Button } from './ui/button';
import { Alert, AlertDescription } from './ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger } from './ui/dialog';
import { CoachOrb } from './CoachStage';
import {
  ErrorFixtures,
  GrammarPoint,
  TermText,
  ModelDialogue,
  Objectives,
} from './LessonMaterials';
import { getHello, languageToneOf, toneOf } from './lesson-ui';
import { LEARNER_NAME_MAX, normalizeLearnerName, personalizeTerms } from '@/lib/learner-name';
import type { ScenarioPresentation } from '@/lib/presentation';
import {
  LEVELS,
  getLesson,
  getUnits,
  isLessonId,
  isPracticeLanguage,
  PRACTICE_LANGUAGES,
  type LessonSelection,
  type Lesson,
  type PracticeLanguage,
} from '@/lib/lessons';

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
          <Globe2 aria-hidden="true" /> Pick your language
        </h2>
        <p className="panel-sub">Your coach explains everything in English.</p>
      </div>
      <div className="language-options-scroll" aria-label="Available languages">
      <fieldset className="lang-grid" disabled={disabled}>
        <legend className="sr-only">Practice language</legend>
        {PRACTICE_LANGUAGES.map((pack, index) => {
          const { id, name, nativeName, flag } = pack;
          const pickerLabel = 'pickerLabel' in pack ? pack.pickerLabel : { name, nativeName };
          const hello = getHello(id, selection.level);
          const checked = selection.language === id;
          return (
            <label key={id} className="lang-tile" data-tone={languageToneOf(index)} data-checked={checked}>
              <input
                type="radio"
                name="practice-language"
                className="visually-hidden-input"
                aria-label={name}
                title={name}
                value={id}
                checked={checked}
                onChange={({ target: { value } }) => {
                  if (isPracticeLanguage(value)) onChange({ ...selection, language: value });
                }}
              />
              {flag ? (
                <span className="lang-flag" role="img" aria-label={`${flag.country} flag`} title={`${flag.country} · language illustration`}>
                  {flag.symbol}
                </span>
              ) : null}
              <span className="lang-hello" lang={id}>
                {hello.text}
              </span>
              <span className="lang-native" lang={id}>
                {pickerLabel.nativeName}
              </span>
              <span className="lang-english">{pickerLabel.name}</span>
            </label>
          );
        })}
      </fieldset>
      </div>
      {extras ? (
        <Dialog>
          <DialogTrigger asChild><Button variant="ghost" size="sm" className="saved-progress-trigger"><Trophy aria-hidden="true" /> Your saved progress <ArrowRight aria-hidden="true" /></Button></DialogTrigger>
          <DialogContent className="saved-progress-dialog"><DialogTitle>Your saved progress</DialogTitle><DialogDescription>Practice days and badges saved in this browser.</DialogDescription>{extras}</DialogContent>
        </Dialog>
      ) : null}
    </section>
  );
}

function LessonPath({ selection, disabled, onChange, completedLessonIds }: {
  selection: LessonSelection;
  disabled: boolean;
  onChange: (selection: LessonSelection) => void;
  completedLessonIds: readonly string[];
}) {
  const level = LEVELS.find(({ id }) => id === selection.level) ?? LEVELS[0];
  const units = getUnits(selection.level);
  const lessonIds = units.flatMap((unit) => unit.lessons.map((lesson) => lesson.id));
  const completed = lessonIds.filter((id) => completedLessonIds.includes(id)).length;
  return (
    <section className="panel path-panel" aria-labelledby="path-heading">
      <div className="panel-head panel-head-row">
        <h2 id="path-heading" className="panel-title"><Route aria-hidden="true" /> Your learning path</h2>
        <Tooltip>
          <TooltipTrigger asChild><button type="button" className="level-chip" aria-describedby="level-alignment">{level.title}<Info aria-hidden="true" /></button></TooltipTrigger>
          <TooltipContent className="level-tip">{level.alignment}</TooltipContent>
        </Tooltip>
        <span id="level-alignment" className="sr-only">{level.alignment}</span>
      </div>
      <p className="path-instruction">Choose what you’d like to practice.</p>
      <div className="learning-journey" role="radiogroup" aria-label="Choose a lesson" aria-disabled={disabled}>
        <div className="path-steps">
          {units.map((unit, unitIndex) => (
            <div className="learning-unit" key={unit.id}>
              <p className="learning-unit-heading">Unit {unitIndex + 1} · {unit.title}</p>
              {unit.lessons.map((outline) => {
                const selected = selection.lessonId === outline.id;
                const done = completedLessonIds.includes(outline.id);
                return <label key={outline.id} className="learning-step" data-selected={selected} data-complete={done}>
                  <input type="radio" name="lesson" className="visually-hidden-input" value={outline.id} checked={selected} disabled={disabled} aria-controls="lesson-preview"
                    onChange={({ target: { value } }) => { if (isLessonId(value)) onChange({ ...selection, lessonId: value }); }} />
                  <span className="learning-step-dot" aria-hidden="true">{done ? <Check /> : lessonIds.indexOf(outline.id) + 1}</span>
                  <span className="learning-step-copy"><span className="learning-step-title">{outline.title}</span>
                  </span>
                </label>;
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="learning-path-footer">
        <div className="learning-path-progress"><span>{completed} of {lessonIds.length} lessons complete</span><progress max={lessonIds.length} value={completed} aria-label="Completed lessons" /></div>
      </div>
    </section>
  );
}

function PreviewExpressions({ lesson, language }: { lesson: Lesson; language: PracticeLanguage }) {
  const [page, setPage] = useState(0);
  const start = page * 2;
  const pageCount = Math.ceil(lesson.vocabulary.length / 2);
  return <div className="expression-preview">
    <ol className="preview-reference" start={start + 1}>
      {lesson.vocabulary.slice(start, start + 2).map((term, index) => <li key={term.text} data-tone={toneOf(start + index)}><TermText term={term} language={language} size="sm" /></li>)}
    </ol>
    <div className="preview-pager"><span aria-live="polite">Expressions {start + 1}–{Math.min(start + 2, lesson.vocabulary.length)} of {lesson.vocabulary.length}</span><div>
      <Button variant="outline" size="icon-sm" aria-label="Previous expressions" disabled={page === 0} onClick={() => setPage((value) => value - 1)}><ChevronLeft /></Button>
      <Button variant="outline" size="icon-sm" aria-label="Next expressions" disabled={page === pageCount - 1} onClick={() => setPage((value) => value + 1)}><ChevronRight /></Button>
    </div></div>
  </div>;
}

function LessonPreview({ selection, learnerName }: { selection: LessonSelection; learnerName: string | null }) {
  const base = getLesson(selection);
  // Name cards show the learner's own name where the card's script allows it (lib/learner-name.ts).
  const lesson = learnerName ? { ...base, vocabulary: personalizeTerms(base.vocabulary, learnerName) } : base;
  return (
    <section id="lesson-preview" className="panel preview-panel" aria-labelledby="preview-heading" tabIndex={-1}>
      <p className="sr-only" role="status">Selected lesson: {lesson.title}</p>
      <div className="panel-head">
        <p className="preview-eyebrow"><BookOpen aria-hidden="true" /> Inside this lesson <span>Lesson {getUnits(selection.level).flatMap((unit) => unit.lessons.map((item) => item.id)).indexOf(selection.lessonId) + 1} · {lesson.vocabulary.length} expressions</span></p>
        <h2 id="preview-heading" className="preview-title">
          {lesson.title}
        </h2>
      </div>
      <Tabs key={`${selection.language}:${selection.lessonId}`} defaultValue="words" className="pill-tabs preview-tabs">
        <TabsList aria-label="Lesson material">
          <TabsTrigger value="words">Words</TabsTrigger>
          <TabsTrigger value="goals">Goals</TabsTrigger>
          <TabsTrigger value="grammar">Grammar</TabsTrigger>
          <TabsTrigger value="dialogue">Dialogue</TabsTrigger>
          <TabsTrigger value="mistakes">Mistakes</TabsTrigger>
        </TabsList>
        <TabsContent value="words" className="scroll-pane">
          <PreviewExpressions key={`${selection.language}:${selection.lessonId}`} lesson={lesson} language={selection.language} />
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
    </section>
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
  completedLessonIds = [],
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
  completedLessonIds?: readonly string[];
  /** The name as typed (optional); saved in this browser by the caller. */
  learnerName: string;
  onLearnerNameChange: (name: string) => void;
}) {
  const lesson = getLesson(selection);
  const hello = getHello(selection.language, selection.level);
  const name = normalizeLearnerName(learnerName);
  const sampleExpressions = (name ? personalizeTerms(lesson.vocabulary, name) : [...lesson.vocabulary])
    .filter((term) => term.text !== hello.text)
    .sort((a, b) => (a.text.length + (a.reading?.length ?? 0) + a.english.length) - (b.text.length + (b.reading?.length ?? 0) + b.english.length))
    .slice(0, 2);
  return (
    <div className="landing" data-tone={languageToneOf(PRACTICE_LANGUAGES.findIndex((pack) => pack.id === selection.language))}>
      <section className="landing-hero" aria-labelledby="start-heading">
        <p className="hero-eyebrow"><AudioLines aria-hidden="true" /> AI-powered speaking practice</p>
        <h2 id="start-heading" className="hero-headline">Practice real<br />conversations.<span>One lesson at a time.</span></h2>
        <p className="hero-description">Build confidence in a new language with real-time voice practice and English guidance.</p>
        <ul className="hero-features" aria-label="Practice features">
          <li><Mic aria-hidden="true" /><span>Voice<br />practice</span></li>
          <li><BookOpen aria-hidden="true" /><span>Guided<br />lessons</span></li>
          <li><MessageCircle aria-hidden="true" /><span>Written<br />recap</span></li>
          <li><Trophy aria-hidden="true" /><span>Saved<br />progress</span></li>
        </ul>
      </section>
      <LanguageTiles selection={selection} disabled={isLoading} onChange={onSelectionChange} extras={extras} />
      <section className="landing-stage" aria-label="Your voice coach">
        <p className="hello-bubble" key={selection.language} data-tone={languageToneOf(PRACTICE_LANGUAGES.findIndex((pack) => pack.id === selection.language))}>
          {name ? <span className="hello-personal" lang="en">Hi, {name}!</span> : null}
          <span className="hello-native" lang={selection.language}>{hello.text}!</span>
          {hello.reading ? <span className="hello-reading" lang={`${selection.language}-Latn`}>{hello.reading}</span> : null}
          <span className="hello-english">{hello.english}</span>
        </p>
        <div className="landing-character"><span className="character-orbit" aria-hidden="true" /><CoachOrb activity={{ state: isLoading ? 'connecting' : 'idle', micEnabled: false }} size="landing" /></div>
        <div className="mascot-expressions" aria-label="Examples from this lesson">
          {sampleExpressions.map((term) => <div className="mascot-expression" key={term.text}>
            <span className="mascot-expression-label">Try saying</span>
            <TermText term={term} language={selection.language} size="sm" />
          </div>)}
        </div>
      </section>
      <section className="landing-action" aria-label="Start your practice">
        <label className="setup-name" data-filled={!!name}>
          <span>What should your coach call you? <small>Optional</small></span>
          <input type="text" value={learnerName} placeholder="Your name" maxLength={LEARNER_NAME_MAX} autoComplete="given-name" autoCapitalize="words" spellCheck={false} enterKeyHint="done" disabled={isLoading} aria-describedby="name-bubble-hint" onChange={({ target: { value } }) => onLearnerNameChange(value)} />
        </label>
        <span id="name-bubble-hint" className="sr-only">Saved in this browser only. Leave empty and your coach will ask.</span>
        <div className="start-block">
          <Button size="lg" className="start-button" disabled={isLoading} aria-busy={isLoading} onClick={onStart}>
            {isLoading ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Mic data-icon="inline-start" />}
            {isLoading ? 'Connecting…' : scenario.startLabel}<ArrowRight aria-hidden="true" />
          </Button>
          <p className="start-note">Your microphone starts here.<br />Practice “{lesson.title}”.</p>
          {error ? <Alert variant="destructive" className="start-error"><AlertDescription>{error}</AlertDescription></Alert> : null}
        </div>
      </section>
      <div className="lesson-sidebar">
        <LessonPath selection={selection} disabled={isLoading} onChange={onSelectionChange} completedLessonIds={completedLessonIds} />
        <LessonPreview selection={selection} learnerName={name} />
      </div>
    </div>
  );
}
