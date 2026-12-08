'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { Check, Crown, Ear, EyeOff, RotateCcw, Sparkles, Undo2, Waves } from 'lucide-react';
import { ErrorFixtures, GrammarPoint, ModelDialogue, ReadingConvention } from './LessonMaterials';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { toneOf } from './lesson-ui';
import type { GameFx } from './game-fx';
import { getTermFollow, type CardState, type CardTier, type LessonGame, type TermFollow } from '@/lib/game';
import type { InspectionMessage } from '@/lib/inspection';
import type { PracticeLanguage } from '@/lib/lessons';

export type { CardTier };

const TIER_COPY: Record<CardTier, string> = {
  unseen: 'Not heard yet',
  heard: 'Coach said it',
  said: 'You said it',
  own: 'On your own',
  again: 'Brought back',
};

function isCollected(tier: CardTier) {
  return tier === 'said' || tier === 'own' || tier === 'again';
}

function FlipCard({
  card,
  language,
  follow,
  speaker,
  spotlight,
  pop,
}: {
  card: CardState;
  language: PracticeLanguage;
  follow?: TermFollow | null;
  speaker?: 'user' | 'agent';
  spotlight: boolean;
  pop: boolean;
}) {
  const [flipped, setFlipped] = useState(false);
  const { tier, index } = card;
  const following = !!follow && follow.reachedCount > 0;
  const collected = isCollected(tier);
  return (
    <li className="flip-slot">
      <button
        type="button"
        className="flip-card"
        data-tone={toneOf(index)}
        data-tier={tier}
        data-pop={pop}
        data-following={following}
        data-spotlight={spotlight}
        data-speaker={following ? speaker : undefined}
        aria-pressed={flipped}
        aria-label={`${card.text}${card.reading ? ` (${card.reading})` : ''}. ${flipped ? `Meaning: ${card.english}. ` : ''}${collected && card.saidMatch === 'close' ? 'The coach understood you (close match)' : TIER_COPY[tier]}. Flip card`}
        onClick={() => setFlipped((value) => !value)}
      >
        <span className="flip-inner" data-flipped={flipped}>
          <span className="flip-face flip-front">
            <span className="flip-text" lang={language}>
              {following
                ? follow.segments.map((segment, segmentIndex) => (
                    <span
                      key={segmentIndex}
                      className="seg"
                      data-reached={segment.reached}
                      style={{ '--seg': segmentIndex } as CSSProperties}
                    >
                      {segment.text}
                    </span>
                  ))
                : card.text}
            </span>
            {card.reading ? (
              <span className="flip-reading" lang={`${language}-Latn`}>
                {card.reading}
              </span>
            ) : null}
            <span className="flip-chips">
              {tier === 'unseen' ? (
                <span className="tier-chip" data-tier="unseen">
                  <EyeOff aria-hidden="true" />
                  Not heard yet
                </span>
              ) : card.heard ? (
                <span className="tier-chip" data-tier="heard">
                  <Ear aria-hidden="true" />
                  Coach said it
                </span>
              ) : null}
            </span>
          </span>
          <span className="flip-face flip-back">
            <span className="flip-english" lang="en">
              {card.english}
            </span>
            <span className="flip-hint">
              <RotateCcw aria-hidden="true" /> Tap to flip back
            </span>
          </span>
        </span>
        {collected ? (
          card.saidMatch === 'close' && tier !== 'own' && tier !== 'again' ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="said-stamp" data-tier={tier} data-close="true">
                  <Waves aria-hidden="true" />
                  The coach understood you
                </span>
              </TooltipTrigger>
              <TooltipContent>Collected from a close match in the transcript</TooltipContent>
            </Tooltip>
          ) : (
            <span className="said-stamp" data-tier={tier}>
              {tier === 'own' ? <Crown aria-hidden="true" /> : tier === 'again' ? <Undo2 aria-hidden="true" /> : <Check aria-hidden="true" />}
              {TIER_COPY[tier]}
            </span>
          )
        ) : null}
        {pop ? (
          <span className="burst" aria-hidden="true">
            {Array.from({ length: 6 }, (_, dot) => (
              <i key={dot} />
            ))}
          </span>
        ) : null}
      </button>
    </li>
  );
}

/** The learner turn that just completed, for ~1.2s, so its follow-along resolves visibly. */
function useJustCompletedLearnerTurn(game: LessonGame): InspectionMessage | null {
  const [recent, setRecent] = useState<InspectionMessage | null>(null);
  const lastEvent = game.events.at(-1)?.turnId;
  const quote = game.events.at(-1)?.quote;
  useEffect(() => {
    if (!lastEvent || !quote) return;
    setRecent({ id: lastEvent, role: 'user', text: quote });
    const timer = window.setTimeout(() => setRecent(null), 1200);
    return () => window.clearTimeout(timer);
  }, [lastEvent, quote]);
  return recent;
}

/** Progress gems: one per word, filled when the transcript shows the learner said it. */
export function Gems({ tiers, flourish = false }: { tiers: CardTier[]; flourish?: boolean }) {
  return (
    <span className="gems" data-flourish={flourish} aria-hidden="true">
      {tiers.map((tier, index) => (
        <i key={index} data-on={isCollected(tier)} data-tier={tier} data-tone={toneOf(index)} />
      ))}
    </span>
  );
}

/**
 * Session rail: the lesson's six words as flip cards with tiers from the game
 * engine, and a tab with the rest of the lesson. While a turn streams in, the
 * card being spoken lights up word by word (visual only).
 */
export function CardRail({
  game,
  streaming,
  fx,
}: {
  game: LessonGame;
  /** The in-progress transcript turn, if any. */
  streaming?: InspectionMessage | null;
  fx: GameFx;
}) {
  const { selection, lesson, cards } = game;
  const tiers = cards.map((card) => card.tier);
  const heard = cards.filter((card) => card.heard).length;
  const collected = tiers.filter(isCollected).length;
  const justCompleted = useJustCompletedLearnerTurn(game);
  const live = streaming && streaming.text.trim() && streaming.text !== '…' ? streaming : justCompleted;
  const follows = cards.map((card) =>
    live ? getTermFollow(card, live.text, selection.language, { completedLearnerTurn: live === justCompleted }) : null,
  );
  let spotlight = -1;
  let best = 0;
  follows.forEach((follow, index) => {
    if (!follow || !follow.reachedCount) return;
    const ratio = follow.reachedCount / follow.total;
    if (ratio > best) {
      best = ratio;
      spotlight = index;
    }
  });
  return (
    <section className="panel rail-panel" aria-label="Lesson words">
      <Tabs defaultValue="words" className="pill-tabs rail-tabs">
        <TabsList aria-label="Lesson material">
          <TabsTrigger value="words">
            <Sparkles aria-hidden="true" /> Words to practice
          </TabsTrigger>
          <TabsTrigger value="lesson">Lesson notes</TabsTrigger>
        </TabsList>
        <TabsContent value="words" className="rail-words">
          <div className="collect-head">
            <Gems tiers={tiers} flourish={fx.fullSet} />
            <p className="collect-count" aria-live="polite">
              <strong>
                {collected} of {cards.length} collected
              </strong>
              <span>
                Coach modeled {heard} of {cards.length}
              </span>
            </p>
          </div>
          <ol className="flip-grid" aria-label={`Words for ${lesson.title}`}>
            {cards.map((card, index) => (
              <FlipCard
                key={card.text}
                card={card}
                language={selection.language}
                follow={follows[index]}
                speaker={live?.role}
                spotlight={index === spotlight}
                pop={fx.popped.includes(index)}
              />
            ))}
          </ol>
          <p className="rail-caveat">Readings below the words help you say them aloud; listen to the coach for pronunciation. Tap a card for its meaning. Marks reflect the transcript, not pronunciation accuracy.</p>
        </TabsContent>
        <TabsContent value="lesson" className="scroll-pane">
          <ReadingConvention language={selection.language} />
          <GrammarPoint lesson={lesson} language={selection.language} />
          <ModelDialogue lesson={lesson} language={selection.language} />
          <ErrorFixtures lesson={lesson} language={selection.language} />
        </TabsContent>
      </Tabs>
    </section>
  );
}
