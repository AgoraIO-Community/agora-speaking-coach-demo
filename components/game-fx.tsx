'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameEvent } from '@/lib/game';

/** Transient visuals fired once per game event id. */
export interface GameFx {
  /** Card indexes that just became said/own: a small pop. */
  popped: number[];
  /** Small toasts near the captions (pair, fixed-it). */
  toasts: { id: string; label: string }[];
  /** Round end: every task star lit. */
  celebrate: boolean;
  /** All six cards collected: gem-row flourish. */
  fullSet: boolean;
  /** Scene round earned its medal. */
  medal: boolean;
}

export const EMPTY_FX: GameFx = { popped: [], toasts: [], celebrate: false, fullSet: false, medal: false };

const TOAST_LABEL: Partial<Record<GameEvent['kind'], string>> = {
  pair: 'Two phrases in one go',
  'fixed-it': 'Fixed it',
};

/**
 * Diffs event ids against what has already fired and schedules the matching
 * visual. Visual only: the events themselves come from lib/game.
 */
export function useGameFx(events: readonly GameEvent[] | undefined) {
  const seen = useRef(new Set<string>());
  const timers = useRef<number[]>([]);
  const [fx, setFx] = useState<GameFx>(EMPTY_FX);

  useEffect(() => {
    if (!events?.length) return;
    const fresh = events.filter((event) => !seen.current.has(event.id));
    if (!fresh.length) return;
    fresh.forEach((event) => seen.current.add(event.id));
    const later = (ms: number, update: (previous: GameFx) => GameFx) => {
      timers.current.push(window.setTimeout(() => setFx(update), ms));
    };
    for (const event of fresh) {
      if ((event.kind === 'card-said' || event.kind === 'card-own') && event.term !== undefined) {
        const term = event.term;
        setFx((previous) => ({ ...previous, popped: [...previous.popped.filter((index) => index !== term), term] }));
        later(900, (previous) => ({ ...previous, popped: previous.popped.filter((index) => index !== term) }));
      }
      const label = TOAST_LABEL[event.kind];
      if (label) {
        const toast = { id: event.id, label };
        setFx((previous) => ({ ...previous, toasts: [...previous.toasts, toast].slice(-2) }));
        later(2600, (previous) => ({ ...previous, toasts: previous.toasts.filter(({ id }) => id !== toast.id) }));
      }
      if (event.kind === 'all-tasks') {
        setFx((previous) => ({ ...previous, celebrate: true }));
        later(3200, (previous) => ({ ...previous, celebrate: false }));
      }
      if (event.kind === 'full-set') {
        setFx((previous) => ({ ...previous, fullSet: true }));
        later(2000, (previous) => ({ ...previous, fullSet: false }));
      }
      if (event.kind === 'scene-medal') {
        setFx((previous) => ({ ...previous, medal: true }));
        later(3600, (previous) => ({ ...previous, medal: false }));
      }
    }
  }, [events]);

  useEffect(
    () => () => {
      timers.current.forEach((timer) => window.clearTimeout(timer));
    },
    [],
  );

  /** Forget fired ids (a new session reuses turn ids). */
  const reset = useCallback(() => {
    seen.current = new Set();
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
    setFx(EMPTY_FX);
  }, []);

  return { fx, reset };
}
