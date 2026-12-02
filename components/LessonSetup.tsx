'use client';

import { Info, Loader2, Mic } from 'lucide-react';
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
import type { ScenarioPresentation } from '@/lib/presentation';
import {
  LEVELS,
  getLesson,
  getUnits,
  isLessonId,
  isPracticeLanguage,
  PRACTICE_LANGUAGES,
  type LessonSelection,
} from '@/lib/lessons';

// Fixed geometry for the winding lesson path (px).
const ROW = 44;
const LABEL = 22;
const TRACK = 78;
const NODE_X = [21, 57];

/** Decorative "hello" in every language, drifting behind the landing view. */
function HelloCloud({ level }: { level: LessonSelection['level'] }) {
  return (
    <div className="hello-cloud" aria-hidden="true">
      {PRACTICE_LANGUAGES.map(({ id }, index) => (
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
        {PRACTICE_LANGUAGES.map(({ id, name, nativeName }, index) => {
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
  selection,
  disabled,
  onChange,
  renderNodeMeta,
}: {
  selection: LessonSelection;
  disabled: boolean;
  onChange: (selection: LessonSelection) => void;
  /** Optional per-lesson extras (best stars, scene medal) from a later game layer. */
  renderNodeMeta?: (lessonId: string) => React.ReactNode;
}) {
  const level = LEVELS.find(({ id }) => id === selection.level) ?? LEVELS[0];
  const units = getUnits(selection.level);
  // Lay out rows once so the connector can be drawn through the node centres.
  let y = 0;
  let nodeIndex = 0;
  const rows: (
    | { kind: 'unit'; key: string; label: string; top: number }
    | { kind: 'lesson'; key: string; id: string; title: string; number: number; top: number; x: number }
  )[] = [];
  units.forEach((unit, unitIndex) => {
    rows.push({ kind: 'unit', key: unit.id, label: `Unit ${unitIndex + 1} · ${unit.title}`, top: y });
    y += LABEL;
    unit.lessons.forEach((outline) => {
      rows.push({
        kind: 'lesson',
        key: outline.id,
        id: outline.id,
        title: outline.title,
        number: nodeIndex + 1,
        top: y,
        x: NODE_X[nodeIndex % 2],
      });
      nodeIndex += 1;
      y += ROW;
    });
  });
  const nodes = rows.filter((row) => row.kind === 'lesson');
  const selectedIndex = nodes.findIndex((node) => node.id === selection.lessonId);
  const segments = nodes.slice(1).map((node, index) => {
    const from = nodes[index];
    const y0 = from.top + ROW / 2;
    const y1 = node.top + ROW / 2;
    const mid = (y0 + y1) / 2;
    return {
      d: `M ${from.x} ${y0} C ${from.x} ${mid}, ${node.x} ${mid}, ${node.x} ${y1}`,
      done: index < selectedIndex,
    };
  });
  return (
    <section className="panel path-panel" aria-labelledby="path-heading">
      <div className="panel-head panel-head-row">
        <h2 id="path-heading" className="panel-title">
          Your lesson
        </h2>
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" className="level-chip" aria-describedby="level-alignment">
              {level.title}
              <Info aria-hidden="true" />
            </button>
          </TooltipTrigger>
          <TooltipContent className="level-tip">{level.alignment}</TooltipContent>
        </Tooltip>
        <span id="level-alignment" className="sr-only">
          {level.alignment}
        </span>
      </div>
      <fieldset className="lesson-path" disabled={disabled} style={{ height: y }}>
        <legend className="sr-only">Unit and lesson</legend>
        <svg className="path-line" width={TRACK} height={y} aria-hidden="true">
          {segments.map((segment, index) => (
            <path key={index} d={segment.d} data-done={segment.done} />
          ))}
        </svg>
        {rows.map((row) =>
          row.kind === 'unit' ? (
            <p key={row.key} className="path-unit" style={{ top: row.top, height: LABEL }}>
              {row.label}
            </p>
          ) : (
            <label
              key={row.key}
              className="path-node"
              data-checked={selection.lessonId === row.id}
              data-done={row.number - 1 < selectedIndex}
              style={{ top: row.top, height: ROW, ['--node-x' as string]: `${row.x}px` }}
            >
              <input
                type="radio"
                name="lesson"
                className="visually-hidden-input"
                value={row.id}
                checked={selection.lessonId === row.id}
                onChange={({ target: { value } }) => {
                  if (isLessonId(value)) onChange({ ...selection, lessonId: value });
                }}
              />
              <span className="path-dot" aria-hidden="true">
                {row.number}
              </span>
              <span className="path-title">{row.title}</span>
              {renderNodeMeta ? <span className="path-meta">{renderNodeMeta(row.id)}</span> : null}
            </label>
          ),
        )}
      </fieldset>
    </section>
  );
}

function LessonPreview({ selection, learnerName }: { selection: LessonSelection; learnerName: string | null }) {
  const base = getLesson(selection);
  // Name cards show the learner's own name where the card's script allows it (lib/learner-name.ts).
  const lesson = learnerName ? { ...base, vocabulary: personalizeTerms(base.vocabulary, learnerName) } : base;
  return (
    <section className="panel preview-panel" aria-labelledby="preview-heading">
      <div className="panel-head">
        <p className="panel-eyebrow">{lesson.unit.title}</p>
        <h2 id="preview-heading" className="preview-title">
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
        <TabsContent value="words" className="scroll-pane">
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
  renderNodeMeta,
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
      <LessonPath
        selection={selection}
        disabled={isLoading}
        onChange={onSelectionChange}
        renderNodeMeta={renderNodeMeta}
      />
      <LessonPreview selection={selection} learnerName={name} />
    </div>
  );
}
