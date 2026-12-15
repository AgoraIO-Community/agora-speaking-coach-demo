'use client';

import { useState, type ComponentType, type SVGProps } from 'react';
import {
  Award,
  CalendarDays,
  Clapperboard,
  Languages,
  Layers,
  Medal,
  MessageCircle,
  Star,
  Trophy,
  Undo2,
  Wrench,
} from 'lucide-react';
import { Button } from './ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { toneOf } from './lesson-ui';
import { BADGES } from '@/lib/badges';
import { practiceWeek, type LocalHistory } from '@/lib/history';
import { getUnits, lessonKey, type LessonSelection } from '@/lib/lessons';

type Icon = ComponentType<SVGProps<SVGSVGElement>>;
const BADGE_ICON: Record<string, Icon> = {
  'first-words': MessageCircle,
  'full-set': Layers,
  'unit-done': Trophy,
  'scene-stealer': Clapperboard,
  'two-language-hello': Languages,
  'fixed-it-3': Wrench,
  'brought-back-5': Undo2,
};

const WEEKDAY = new Intl.DateTimeFormat('en-US', { weekday: 'narrow', timeZone: 'UTC' });

/** Seven local days ending today: filled = practiced. Totals only, never a streak. */
export function WeekRow({ week }: { week: ReturnType<typeof practiceWeek> }) {
  return (
    <div className="week-row">
      <CalendarDays aria-hidden="true" className="week-icon" />
      <ol className="week-dots" aria-label="Practice this week">
        {week.days.map(({ day, practiced }) => (
          <li key={day} data-on={practiced} title={day}>
            <span aria-hidden="true">{WEEKDAY.format(new Date(`${day}T00:00:00Z`))}</span>
            <span className="sr-only">
              {day}: {practiced ? 'practiced' : 'no practice'}
            </span>
          </li>
        ))}
      </ol>
      <p className="week-caption">
        {week.daysThisWeek} {week.daysThisWeek === 1 ? 'day' : 'days'} this week · {week.totalDays} in total
      </p>
    </div>
  );
}

/** Earned badges as stickers; unearned as dim outlines with their description in a tooltip. */
export function BadgeShelf({ history, fresh = [] }: { history: LocalHistory; fresh?: string[] }) {
  return (
    <ul className="badge-shelf" aria-label="Badges">
      {BADGES.map((badge, index) => {
        const earned = badge.id in history.badges;
        const IconFor = BADGE_ICON[badge.id] ?? Award;
        return (
          <li key={badge.id}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="badge"
                  data-earned={earned}
                  data-fresh={fresh.includes(badge.id)}
                  data-tone={toneOf(index)}
                  aria-label={`${badge.title}${earned ? '' : ' (not yet)'}: ${badge.description}`}
                >
                  <IconFor aria-hidden="true" />
                </button>
              </TooltipTrigger>
              <TooltipContent className="badge-tip">
                <strong>{badge.title}</strong>
                {earned ? '' : ' · not yet'}
                <br />
                {badge.description}
              </TooltipContent>
            </Tooltip>
          </li>
        );
      })}
    </ul>
  );
}

/** Newly earned badges for the recap, with a one-time pop. */
export function NewBadges({ ids }: { ids: string[] }) {
  const earned = BADGES.filter(({ id }) => ids.includes(id));
  if (!earned.length) return null;
  return (
    <section className="new-badges" aria-label="New badges">
      <h4 className="highlights-title">{earned.length === 1 ? 'New badge' : 'New badges'}</h4>
      <ul>
        {earned.map((badge) => {
          const index = BADGES.indexOf(badge);
          const IconFor = BADGE_ICON[badge.id] ?? Award;
          return (
            <li key={badge.id} className="new-badge" data-tone={toneOf(index)}>
              <span className="badge" data-earned="true" data-fresh="true" data-tone={toneOf(index)} aria-hidden="true">
                <IconFor />
              </span>
              <span>
                <strong>{badge.title}</strong>
                <span className="new-badge-desc">{badge.description}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ClearProgress({ onClear }: { onClear: () => void | Promise<void> }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className="text-link">
          Clear saved progress
        </button>
      </DialogTrigger>
      <DialogContent className="confirm-dialog">
        <DialogHeader>
          <DialogTitle>Clear saved progress?</DialogTitle>
          <DialogDescription>
            This removes your stars, medals, badges, practice days and the name your coach calls you from this browser
            (and your progress from this server, if it keeps a copy). Lessons stay available.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Keep it</Button>
          </DialogClose>
          <Button
            variant="destructive"
            onClick={async () => {
              await onClear();
              setOpen(false);
            }}
          >
            Clear progress
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Setup extras: this week, badges and where progress is saved. Hidden when there is nothing saved. */
export function ProgressExtras({
  history,
  today,
  serverEnabled,
  onClear,
}: {
  history: LocalHistory;
  today: string;
  serverEnabled: boolean;
  onClear: () => void | Promise<void>;
}) {
  return (
    <div className="progress-extras">
      <WeekRow week={practiceWeek(history, today)} />
      <BadgeShelf history={history} />
      <p className="saved-note">
        {serverEnabled ? 'Saved in this browser and on this server.' : 'Saved in this browser only.'}{' '}
        <ClearProgress onClear={onClear} />
      </p>
    </div>
  );
}

/** Best stars and scene medal on a lesson-path node, plus a "Suggested next" tag. */
export function makeNodeMeta(history: LocalHistory, selection: LessonSelection) {
  const order = getUnits(selection.level).flatMap((unit) => unit.lessons.map((lesson) => lesson.id));
  const best = (lessonId: string) => history.lessons[lessonKey({ ...selection, lessonId: lessonId as LessonSelection['lessonId'] })];
  const anyHistory = order.some((id) => best(id));
  const suggested = anyHistory ? order.find((id) => (best(id)?.bestStars ?? 0) < 3) : undefined;
  return function NodeMeta(lessonId: string) {
    const entry = best(lessonId);
    if (!entry && lessonId !== suggested) return null;
    return (
      <span className="node-meta">
        {entry ? (
          <span className="node-stars" aria-label={`Best: ${entry.bestStars} of 3 stars${entry.sceneMedal ? ', scene medal' : ''}`}>
            {[0, 1, 2].map((index) => (
              <Star key={index} aria-hidden="true" data-lit={index < entry.bestStars} />
            ))}
            {entry.sceneMedal ? <Medal aria-hidden="true" className="node-medal" /> : null}
          </span>
        ) : null}
        {lessonId === suggested ? (
          <span className="node-next">
            <span className="node-next-long">Suggested next</span>
            <span className="node-next-short" aria-hidden="true">Next</span>
          </span>
        ) : null}
      </span>
    );
  };
}
