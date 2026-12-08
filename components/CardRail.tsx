'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { Check, Crown, Ear, EyeOff, Sparkles, Undo2, Waves } from 'lucide-react';
import { ErrorFixtures, GrammarPoint, ModelDialogue, ReadingConvention } from './LessonMaterials';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { toneOf } from './lesson-ui';
import type { GameFx } from './game-fx';
import { getTermFollow, type CardState, type CardTier, type LessonGame, type TermFollow } from '@/lib/game';
import type { InspectionMessage } from '@/lib/inspection';
import { getPracticeLanguage, type PracticeLanguage } from '@/lib/lessons';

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

function PracticeCard({ card, language, follow, speaker, spotlight, pop }: {
  card: CardState;
  language: PracticeLanguage;
  follow?: TermFollow | null;
  speaker?: 'user' | 'agent';
  spotlight: boolean;
  pop: boolean;
}) {
  const collected = isCollected(card.tier);
  const following = !!follow && follow.reachedCount > 0;
  return (
    <li className="practice-card" data-tone={toneOf(card.index)} data-tier={card.tier} data-pop={pop} data-speaker={following ? speaker : undefined} data-spotlight={spotlight} data-collected={collected}>
      <span className="practice-word" lang={language}>
        {following ? follow.segments.map((segment, index) => (
          <span key={index} className="seg" data-reached={segment.reached} style={{ '--seg': index } as CSSProperties}>{segment.text}</span>
        )) : card.text}
      </span>
      {card.pronunciation ? (
        <span className="practice-pronunciation" lang="en">
          <span className="practice-guide-label">Say it</span>
          {card.pronunciation}
        </span>
      ) : card.reading ? (
        <span className="practice-pronunciation" lang={`${language}-Latn`}>
          <span className="practice-guide-label" lang="en">Reading aid</span>
          {card.reading}
        </span>
      ) : null}
      <span className="practice-meaning" lang="en">{card.english}</span>
      <span className="practice-evidence">
        <span className="tier-chip" data-tier={card.heard ? 'heard' : 'unseen'}>
          {card.heard ? <Ear aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
          {card.heard ? 'Coach said it' : 'Not heard yet'}
        </span>
      </span>
      {collected ? (
        <span className="said-stamp" data-tier={card.tier} data-close={card.saidMatch === 'close' && card.tier === 'said'}>
          {card.saidMatch === 'close' && card.tier === 'said' ? <Waves aria-hidden="true" /> : card.tier === 'own' ? <Crown aria-hidden="true" /> : card.tier === 'again' ? <Undo2 aria-hidden="true" /> : <Check aria-hidden="true" />}
          {card.saidMatch === 'close' && card.tier === 'said' ? 'The coach understood you' : TIER_COPY[card.tier]}
        </span>
      ) : null}
      {pop ? <span className="burst" aria-hidden="true">{Array.from({ length: 6 }, (_, dot) => <i key={dot} />)}</span> : null}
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
 * Session rail: the lesson's six words as visible practice cards with tiers from the game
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
              <PracticeCard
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
          <p className="rail-caveat">{getPracticeLanguage(selection.language).pronunciationNote} Sound guides are approximate; capitals mark stress. Listen to the coach for pronunciation. Marks reflect the transcript, not pronunciation accuracy.</p>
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
