'use client';

import { useState } from 'react';
import { PostCallFeedback } from './DemoFeedback';
import { ArrowRight, Check, CircleDashed, Crown, Loader2, Medal, MessageSquareQuote, PartyPopper, RotateCcw, Star, ThumbsUp, Undo2 } from 'lucide-react';
import { Button } from './ui/button';
import { Alert, AlertDescription } from './ui/alert';
import { ConversationPanel, type TranscriptMessage } from './agent-ui/conversation-panel';
import { HighlightedText, toneOf } from './lesson-ui';
import { CoachOrb } from './CoachStage';
import { NewBadges, WeekRow } from './ProgressViews';
import type { practiceWeek } from '@/lib/history';
import { getLesson, lessonKey, type LessonSelection, type PracticeLanguage } from '@/lib/lessons';
import type { CardTier, GameEvent, LessonGame, SessionGame } from '@/lib/game';

export type RecapState =
  | { status: 'idle' }
  | { status: 'loading' }
  /** No learner turns: personal feedback would be invented. */
  | { status: 'insufficient' }
  | { status: 'local' }
  | { status: 'unavailable' }
  | {
      status: 'ready';
      strength: string;
      improvements: { quote: string; suggestion: string }[];
    };

function Feedback({ recap, language }: { recap: Exclude<RecapState, { status: 'local' }>; language: PracticeLanguage }) {
  if (recap.status === 'idle' || recap.status === 'loading') {
    return (
      <p className="feedback-state" role="status">
        <Loader2 className="animate-spin" aria-hidden="true" />
        Your coach is writing feedback from the transcript…
      </p>
    );
  }
  if (recap.status === 'insufficient') {
    return (
      <p className="feedback-state">
        <CircleDashed aria-hidden="true" />
        Not enough evidence for personal feedback: no spoken turns of yours were recognized this time. Try again and
        answer your coach out loud.
      </p>
    );
  }
  if (recap.status === 'unavailable') {
    return (
      <p className="feedback-state">
        <CircleDashed aria-hidden="true" />
        Written feedback is unavailable right now. Your words and transcript here are still based on what was
        recognized.
      </p>
    );
  }
  return (
    <div className="feedback">
      <div className="feedback-strength">
        <h4>
          <ThumbsUp aria-hidden="true" /> One strength
        </h4>
        <p>{recap.strength}</p>
      </div>
      {recap.improvements.length > 0 ? (
        <div className="feedback-work">
          <h4>{recap.improvements.length === 1 ? 'One thing to work on' : 'Two things to work on'}</h4>
          <ol>
            {recap.improvements.map((item) => (
              <li key={item.quote}>
                <blockquote lang={language} className="quote-bubble">
                  <span className="sr-only">You said: </span>“{item.quote}”
                </blockquote>
                <p>{item.suggestion}</p>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <p className="feedback-state">No improvements were quoted from your turns.</p>
      )}
    </div>
  );
}

function collected(tier: CardTier) {
  return tier === 'said' || tier === 'own' || tier === 'again';
}

function Stars({ count }: { count: number }) {
  return (
    <span className="recap-stars" aria-label={`${count} of 3 task stars`}>
      {[0, 1, 2].map((index) => (
        <Star key={index} aria-hidden="true" data-lit={index < count} />
      ))}
    </span>
  );
}

function LessonsCovered({ lessons }: { lessons: LessonGame[] }) {
  if (lessons.length === 0) return <p className="feedback-state">No lessons were practiced.</p>;
  return (
    <ol className="covered">
      {lessons.map(({ key, selection, lesson, cards, stars, sceneMedal }) => {
        const said = cards.filter((card) => collected(card.tier)).length;
        return (
          <li key={key} className="covered-lesson">
            <div className="covered-head">
              <h4>{lesson.title}</h4>
              <span className="covered-badges">
                <Stars count={stars} />
                {sceneMedal ? (
                  <span className="medal-chip">
                    <Medal aria-hidden="true" /> Scene medal
                  </span>
                ) : null}
                <span className="covered-count">
                  {said} of {cards.length} said
                </span>
              </span>
            </div>
            <ul className="stickers">
              {cards.map((card) => {
                const done = collected(card.tier);
                return (
                  <li key={card.text} className="sticker" data-tone={toneOf(card.index)} data-produced={done} data-tier={card.tier}>
                    {card.tier === 'own' ? (
                      <Crown aria-hidden="true" />
                    ) : card.tier === 'again' ? (
                      <Undo2 aria-hidden="true" />
                    ) : done ? (
                      <Check aria-hidden="true" />
                    ) : (
                      <CircleDashed aria-hidden="true" />
                    )}
                    <span className="sticker-text" lang={selection.language}>
                      {card.text}
                    </span>
                    {card.reading ? (
                      <span className="sticker-reading" lang={`${selection.language}-Latn`}>
                        {card.reading}
                      </span>
                    ) : null}
                    <span className="sr-only">
                      {card.tier === 'own' ? ': said on your own' : done ? ': you said it' : ': not yet'}
                    </span>
                  </li>
                );
              })}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}

const HIGHLIGHT_LABEL: Partial<Record<GameEvent['kind'], string>> = {
  'card-own': 'Said it on your own',
  'card-said': 'First time saying',
  pair: 'Two phrases in one go',
  'fixed-it': 'Fixed it',
};

function Highlights({ session }: { session: SessionGame }) {
  if (!session.highlights.length) return null;
  return (
    <section className="highlights-block" aria-label="Your moments">
    <h4 className="highlights-title">Your moments</h4>
    <ul className="highlights">
      {session.highlights.map((event, index) => {
        const game = session.lessons.find((lesson) => lesson.events.some(({ id }) => id === event.id));
        const card = event.term !== undefined ? game?.cards[event.term] : undefined;
        const language = game?.selection.language;
        return (
          <li key={event.id} className="highlight" data-tone={toneOf(index + 2)}>
            <p className="highlight-label">
              <Star aria-hidden="true" />
              {HIGHLIGHT_LABEL[event.kind] ?? 'Highlight'}
              {card ? (
                <span className="highlight-term" lang={language}>
                  {card.text}
                </span>
              ) : null}
            </p>
            <blockquote className="quote-bubble" lang={language}>
              <span className="sr-only">You said: </span>“{event.quote}”
            </blockquote>
          </li>
        );
      })}
    </ul>
    </section>
  );
}

/** Ended view: celebration (only when earned), words, feedback, next lesson and the transcript. */
export function RecapView({
  name,
  learnerName,
  recap,
  session,
  language,
  endedByTimeout,
  messages,
  lastSelection,
  starting,
  startError,
  onStart,
  onChangeSetup,
  actions,
  week,
  newBadges = [],
}: {
  name: string;
  /** The learner's display name for this session, if they gave one. */
  learnerName?: string | null;
  recap: RecapState;
  session: SessionGame;
  language: PracticeLanguage;
  endedByTimeout: boolean;
  messages: TranscriptMessage[];
  /** The lesson last on screen: "this lesson" for Practice again. */
  lastSelection: LessonSelection;
  /** A new session is connecting. */
  starting: boolean;
  /** Inline error from a failed restart; the recap stays. */
  startError: string | null;
  /** Starts a new practice session for the given lesson right away. */
  onStart: (selection: LessonSelection) => void;
  /** Back to the setup screen to change language or lesson. */
  onChangeSetup: () => void;
  /** Optional extra actions (e.g. Share recap). */
  actions?: React.ReactNode;
  /** This week's practice days after this session (saved history). */
  week?: ReturnType<typeof practiceWeek> | null;
  /** Badge ids first earned in this session. */
  newBadges?: string[];
}) {
  const [pressed, setPressed] = useState<'again' | 'next' | null>(null);
  const lessons = session.lessons;
  const lastGame =
    lessons.find((item) => lessonKey(item.selection) === lessonKey(lastSelection)) ?? lessons[lessons.length - 1];
  const lastLesson = getLesson(lastSelection);
  const next = lastLesson.next;
  const nextSelection: LessonSelection | null = next ? { ...lastSelection, lessonId: next.id } : null;
  const lastStars = lastGame?.stars ?? 0;
  const roundDone = lastStars === 3;
  const nextIsPrimary = roundDone && !!nextSelection;
  const totalSaid = lessons.reduce((sum, item) => sum + item.cards.filter((card) => collected(card.tier)).length, 0);
  const totalWords = lessons.reduce((sum, item) => sum + item.cards.length, 0);
  const totalStars = lessons.reduce((sum, item) => sum + item.stars, 0);
  const learnerTurns = lessons.reduce((sum, item) => sum + item.learnerTurns, 0);
  const nextCard = lastGame?.cards.find((card) => !collected(card.tier));
  const nextTask = lastGame?.tasks.find((task) => !task.done);
  const terms = lessons.flatMap((item) => item.lesson.vocabulary);
  const start = (action: 'again' | 'next') => {
    const target = action === 'next' && nextSelection ? nextSelection : lastSelection;
    setPressed(action);
    onStart(target);
  };
  const actionButton = (action: 'again' | 'next', primary: boolean) => {
    const busy = starting && pressed === action;
    const label = action === 'next' ? 'Start next lesson' : primary ? 'Practice this lesson again' : 'Practice again';
    return (
      <Button
        key={action}
        size="lg"
        variant={primary ? 'default' : 'outline'}
        className={primary ? 'start-button next-button' : 'secondary-start'}
        disabled={starting}
        aria-busy={busy}
        onClick={() => start(action)}
      >
        {busy ? (
          <Loader2 className="animate-spin" data-icon="inline-start" />
        ) : action === 'again' ? (
          <RotateCcw data-icon="inline-start" />
        ) : null}
        {busy ? 'Connecting…' : label}
        {!busy && action === 'next' ? <ArrowRight data-icon="inline-end" /> : null}
      </Button>
    );
  };
  return (
    <div className="recap">
      <section className="panel recap-hero" aria-labelledby="recap-title">
        {learnerTurns > 0 && totalSaid > 0 ? (
          <span className="confetti" aria-hidden="true">
            {Array.from({ length: 18 }, (_, index) => (
              <i key={index} data-tone={toneOf(index)} />
            ))}
          </span>
        ) : null}
        <p className="panel-eyebrow">
          <PartyPopper aria-hidden="true" /> Session ended
        </p>
        <h2 id="recap-title" className="recap-title">
          {endedByTimeout
            ? learnerName ? `Time’s up, ${learnerName} — here’s what you did` : 'Time’s up — here’s what you did'
            : learnerTurns === 0
              ? learnerName ? `Ready when you are, ${learnerName}` : 'Ready when you are'
              : roundDone
                ? learnerName ? `Practice complete, ${learnerName}!` : 'Practice complete'
                : learnerName ? `Pick up where you left off, ${learnerName}` : 'Pick up where you left off'}
        </h2>
        <p className="recap-stat">
          {learnerTurns === 0 ? (
            <>No turns of yours were recognized this time. Jump back in and your coach will start with the first words.</>
          ) : totalSaid > 0 ? (
            <>
              You said <strong>{totalSaid}</strong> of {totalWords} lesson words
              {roundDone ? ' and lit all three task stars.' : ` — ${lastStars} of 3 task stars so far.`}
            </>
          ) : (
            <>Not yet — no lesson words were recognized from you. Your coach will practice them with you again.</>
          )}
        </p>
        <div className="recap-stats">
          <div className="recap-stat-tile" data-tone="3">
            <strong>{totalSaid}</strong>
            <span>{totalSaid === 1 ? 'word said' : 'words said'}</span>
          </div>
          <div className="recap-stat-tile" data-tone="2">
            <strong>{totalStars}</strong>
            <span>{totalStars === 1 ? 'task star' : 'task stars'}</span>
          </div>
          <div className="recap-orb">
            <CoachOrb activity={{ state: totalSaid > 0 ? 'speaking' : 'idle', micEnabled: false }} size="landing" />
          </div>
        </div>
        {week ? <WeekRow week={week} /> : null}
        {endedByTimeout ? (
          <p className="recap-note" role="status">
            The 10-minute practice window closed. Start again to keep going.
          </p>
        ) : null}
        <div className="next-card">
          <p className="next-label">{nextIsPrimary ? 'Up next' : 'Keep practicing'}</p>
          <p className="next-title">{nextIsPrimary && next ? next.title : lastLesson.title}</p>
          <div className="next-buttons">
            {nextIsPrimary
              ? [actionButton('next', true), actionButton('again', false)]
              : [actionButton('again', true), nextSelection ? actionButton('next', false) : null]}
          </div>
          {startError ? (
            <Alert variant="destructive" className="recap-error">
              <AlertDescription>
                {startError}
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  disabled={starting}
                  onClick={() => start(pressed ?? (nextIsPrimary ? 'next' : 'again'))}
                >
                  Try again
                </Button>
              </AlertDescription>
            </Alert>
          ) : (
            <p className="recap-note">Starts right away and asks for your microphone.</p>
          )}
          <div className="next-actions">
            {actions}
            <button type="button" className="setup-link" disabled={starting} onClick={onChangeSetup}>
              Change language or lesson
            </button>
          </div>
        </div>
      </section>

      <section className="panel recap-words" aria-labelledby="covered-heading">
        <div className="panel-head">
          <h3 id="covered-heading" className="panel-title">
            Your lesson words
          </h3>
          <p className="panel-sub">Based on the recognized transcript.</p>
        </div>
        <div className="scroll-pane">
          <LessonsCovered lessons={lessons} />
        </div>
      </section>

      <section className="panel recap-feedback" aria-labelledby="feedback-heading">
        <div className="panel-head">
          <h3 id="feedback-heading" className="panel-title">
            <MessageSquareQuote aria-hidden="true" /> {recap.status === 'local' ? 'Practice summary' : 'Coach feedback'}
          </h3>
          <p className="panel-sub">Based on your recognized words.</p>
        </div>
        <div className="scroll-pane">
          <NewBadges ids={newBadges} />
          <Highlights session={session} />
          {recap.status === 'local' ? (
            <div className="feedback">
              <p>You took {learnerTurns} {learnerTurns === 1 ? 'turn' : 'turns'} and practiced {totalSaid} of {totalWords} expressions.</p>
              <h4>Try next</h4>
              {nextCard ? (
                <p>Say <strong lang={language}>{nextCard.text}</strong> ({nextCard.english}) in your own sentence.</p>
              ) : (
                <p>{nextTask?.prompt ?? (next ? 'Continue with “' + next.title + '”.' : 'Try the scene without looking at the cards.')}</p>
              )}
            </div>
          ) : (
            <Feedback recap={recap} language={language} />
          )}
          <PostCallFeedback />
        </div>
      </section>

      <section className="panel recap-transcript" aria-labelledby="transcript-heading">
        <div className="panel-head">
          <h3 id="transcript-heading" className="panel-title">
            Transcript
          </h3>
        </div>
          <ConversationPanel
            id="last-session-transcript"
            name={name}
            messages={messages}
            pending={false}
            voiceState="ended"
            className="demo-conversation"
            emptyText="No transcript was captured."
            renderText={(text) => <HighlightedText text={text} terms={terms} language={language} />}
          />
      </section>
    </div>
  );
}
