// Badges: a small data-driven list of predicates over saved history.
// Awarded by `mergeHistory` when first satisfied; never revoked. Badges
// describe practice that happened, never a level or a score.
import { KNOWN_LESSONS, type LocalHistory } from './history';
import { LESSON_IDS, LEVELS } from './lessons';

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  earned: (history: LocalHistory) => boolean;
}

const lessonEntries = (history: LocalHistory) => Object.entries(history.lessons);
const saidCount = (cards: LocalHistory['lessons'][string]['cards']) => Object.keys(cards).length;

export const BADGES: readonly BadgeDefinition[] = [
  {
    id: 'first-words',
    title: 'First words',
    description: 'You said your first expression from a card.',
    earned: (history) => lessonEntries(history).some(([, lesson]) => saidCount(lesson.cards) > 0),
  },
  {
    id: 'full-set',
    title: 'Full set',
    description: 'You said all six expressions of one lesson.',
    earned: (history) => lessonEntries(history).some(([, lesson]) => saidCount(lesson.cards) >= 6),
  },
  {
    id: 'unit-done',
    title: 'Unit done',
    description: 'You earned three stars in both lessons of a unit.',
    earned: (history) => {
      const languages = new Set(Array.from(KNOWN_LESSONS.values(), ({ language }) => language));
      return [...languages].some((language) => LEVELS.some(({ id: level, units }) => units.some(({ lessons }) =>
        lessons.every(({ id }) => history.lessons[`${language}:${level}:${id}`]?.bestStars === 3))));
    },
  },
  {
    id: 'scene-stealer',
    title: 'Scene stealer',
    description: 'You completed a scene round in character.',
    earned: (history) => lessonEntries(history).some(([, lesson]) => lesson.sceneMedal),
  },
  {
    id: 'two-language-hello',
    title: 'Two-language hello',
    description: 'You said the first greeting in two languages.',
    earned: (history) => new Set(lessonEntries(history)
      .filter(([key, lesson]) => key.endsWith(`:${LESSON_IDS[0]}`) && lesson.cards[0])
      .map(([key]) => key.split(':')[0])).size >= 2,
  },
  {
    id: 'fixed-it-3',
    title: 'Fixed it ×3',
    description: 'You fixed three common mistakes after making them.',
    earned: (history) => lessonEntries(history).reduce((sum, [, lesson]) => sum + lesson.fixed.length, 0) >= 3,
  },
  {
    id: 'brought-back-5',
    title: 'Brought back ×5',
    description: 'You said five expressions again in a later session.',
    earned: (history) => lessonEntries(history).reduce((sum, [, lesson]) => sum + Object.values(lesson.cards).filter(({ tier }) => tier === 'again').length, 0) >= 5,
  },
];

export const BADGE_IDS: readonly string[] = BADGES.map(({ id }) => id);

/** Add every newly satisfied badge with `earnedAt = now`. Existing badges are kept as they are. */
export function awardBadges(history: LocalHistory, now: number): LocalHistory {
  const badges = { ...history.badges };
  for (const badge of BADGES) if (!(badge.id in badges) && badge.earned(history)) badges[badge.id] = now;
  return { ...history, badges };
}
