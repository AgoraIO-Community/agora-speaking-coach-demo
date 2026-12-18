'use client';

import { useCallback, useState } from 'react';
import { Clapperboard, Medal, Pause, Play, Sparkles, Star } from 'lucide-react';
import { AgentSignal } from './AgentSignal';
import { Button } from './ui/button';
import { HighlightedText, toneOf } from './lesson-ui';
import type { GameFx } from './game-fx';
import type { SessionMode, TaskState } from '@/lib/game';
import type { AgentSignalSnapshot } from '@/lib/agent-signal';
import type { InspectionMessage } from '@/lib/inspection';
import { getLesson, type LessonSelection } from '@/lib/lessons';

/** The voice orb plus its pause-animation control. */
export function CoachOrb({
  activity,
  size,
  ringTarget,
}: {
  activity: AgentSignalSnapshot;
  size: 'landing' | 'stage';
  ringTarget?: boolean;
}) {
  const [paused, setPaused] = useState(false);
  const levelTarget = useCallback(() => document.querySelector<HTMLElement>('.demo-dock-host'), []);
  return (
    <div className="coach-orb" data-size={size} data-state={activity.state}>
      <AgentSignal activity={activity} paused={paused} levelTarget={ringTarget ? levelTarget : undefined} />
      <Button
        variant="ghost"
        size="icon-sm"
        className="orb-pause"
        aria-label={paused ? 'Resume coach animation' : 'Pause coach animation'}
        aria-pressed={paused}
        onClick={() => setPaused((value) => !value)}
      >
        {paused ? <Play /> : <Pause />}
      </Button>
    </div>
  );
}

export function statusWord(activity: AgentSignalSnapshot, stopped: boolean): string {
  if (stopped) return 'Your coach has stopped';
  switch (activity.state) {
    case 'connecting':
      return 'Connecting to your coach…';
    case 'listening':
      return activity.micEnabled ? 'Listening… your turn' : 'Your microphone is muted';
    case 'thinking':
      return 'Thinking…';
    case 'speaking':
      return 'Your coach is speaking';
    case 'error':
      return 'Connection needs attention';
    case 'ended':
      return 'Session ended';
    default:
      return 'Ready when you are';
  }
}

/** One star per lesson task; lit when a task is done. Unlit means "not yet", never failed. */
export function TaskStars({
  tasks,
  onPlayScene,
  sceneMedal = false,
  mode = 'practice',
}: {
  tasks: readonly Pick<TaskState, 'prompt' | 'done' | 'evidence' | 'evidenceQuote'>[];
  /** Shown only once every star is lit (practice mode). */
  onPlayScene?: () => void;
  sceneMedal?: boolean;
  mode?: SessionMode;
}) {
  const lit = tasks.filter((task) => task.done).length;
  return (
    <div className="task-stars" data-mode={mode}>
      <p className="sr-only">
        {lit} of {tasks.length} lesson tasks done{mode === 'scene' ? ' in the scene' : ''}
      </p>
      <ol className="task-list">
        {tasks.map((task) => {
          const judged = task.done && task.evidence === 'judged';
          return (
            <li
              key={task.prompt}
              className="task"
              data-lit={task.done}
              data-judged={judged}
              title={judged && task.evidenceQuote ? `Coach's read of your words: “${task.evidenceQuote}”` : undefined}
            >
              <span className="task-star">
                <Star aria-hidden="true" />
                {judged ? <Sparkles aria-hidden="true" className="task-sparkle" /> : null}
              </span>
              <span className="task-text">
                <span>{task.prompt}</span>
                {judged ? <small className="task-judged">Coach’s read of your words</small> : null}
              </span>
              <span className="sr-only">
                {task.done ? (judged ? `: done — coach’s read of your words${task.evidenceQuote ? `: “${task.evidenceQuote}”` : ''}` : ': done') : ': not yet'}
              </span>
            </li>
          );
        })}
      </ol>
      {mode === 'scene' && sceneMedal ? (
        <span className="scene-medal">
          <Medal aria-hidden="true" /> Scene medal
        </span>
      ) : null}
      {mode === 'practice' && onPlayScene && tasks.length > 0 && lit === tasks.length ? (
        <button type="button" className="scene-button" onClick={onPlayScene}>
          <Clapperboard aria-hidden="true" />
          Play the scene
        </button>
      ) : null}
    </div>
  );
}

/** Round-end burst: confetti from the orb. Decorative. */
function RoundBurst() {
  return (
    <span className="round-burst" aria-hidden="true">
      {Array.from({ length: 16 }, (_, index) => (
        <i key={index} data-tone={toneOf(index)} />
      ))}
    </span>
  );
}

/** Centre stage of the practice view: orb, state in words and live karaoke captions. */
export function CoachStage({
  activity,
  messages,
  selection,
  switchingTo,
  stopped,
  tasks,
  fx,
  mode = 'practice',
  sceneMedal = false,
  onPlayScene,
}: {
  activity: AgentSignalSnapshot;
  messages: InspectionMessage[];
  selection: LessonSelection;
  /** Title of the lesson being switched to, while a switch is in flight. */
  switchingTo: string | null;
  stopped: boolean;
  /** Task stars from the game engine. */
  tasks: readonly Pick<TaskState, 'prompt' | 'done' | 'evidence' | 'evidenceQuote'>[];
  fx: Pick<GameFx, 'toasts' | 'celebrate' | 'medal'>;
  mode?: SessionMode;
  sceneMedal?: boolean;
  onPlayScene?: () => void;
}) {
  const lesson = getLesson(selection);
  const recent = messages.filter((message) => message.text.trim() && message.text !== '…').slice(-2);
  const current = recent.at(-1);
  const before = recent.length > 1 ? recent[0] : undefined;
  return (
    <section
      className="coach-stage"
      data-switching={!!switchingTo}
      data-celebrate={fx.celebrate || fx.medal}
      aria-label="Your coach"
    >
      {fx.celebrate || fx.medal ? <RoundBurst /> : null}
      <CoachOrb
        activity={switchingTo ? { state: 'connecting', micEnabled: false } : activity}
        size="stage"
        ringTarget
      />
      <p className="stage-status" role="status" data-state={switchingTo ? 'connecting' : activity.state}>
        {switchingTo ? (
          <span>
            Switching to <strong>{switchingTo}</strong>…
          </span>
        ) : (
          statusWord(activity, stopped)
        )}
      </p>
      <div className="captions" aria-label="Recent conversation">
        {switchingTo ? (
          <p className="caption caption-hint">Your coach is restarting for the new lesson.</p>
        ) : current ? (
          <>
            {before ? (
              <p className="caption caption-before" data-role={before.role}>
                <HighlightedText text={before.text} terms={lesson.vocabulary} language={selection.language} />
              </p>
            ) : null}
            <p className="caption caption-now" data-role={current.role} data-streaming={!!current.streaming}>
              <span className="caption-who">{current.role === 'user' ? 'You' : 'Coach'}</span>
              <HighlightedText text={current.text} terms={lesson.vocabulary} language={selection.language} />
            </p>
          </>
        ) : (
          <p className="caption caption-hint">Say hello to start — your coach will guide you.</p>
        )}
      </div>
      <div className="stage-toasts" aria-live="polite">
        {fx.toasts.map((toast) => (
          <span key={toast.id} className="stage-toast">
            <Sparkles aria-hidden="true" />
            {toast.label}
          </span>
        ))}
        {fx.celebrate ? (
          <span className="stage-toast stage-toast-big">
            <Star aria-hidden="true" />
            All three tasks done!
          </span>
        ) : null}
        {fx.medal ? (
          <span className="stage-toast stage-toast-big">
            <Medal aria-hidden="true" />
            Scene medal earned!
          </span>
        ) : null}
      </div>
      <TaskStars tasks={tasks} mode={mode} sceneMedal={sceneMedal} onPlayScene={onPlayScene} />
    </section>
  );
}
