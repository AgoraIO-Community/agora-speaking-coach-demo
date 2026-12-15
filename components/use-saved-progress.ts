'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { EMPTY_HISTORY, type LocalHistory } from '@/lib/history';
import { clearHistory, loadHistory, loadLearnerName, saveHistory, saveLearnerName } from '@/lib/local-history';
import { syncHistory, type ProgressResponse } from '@/lib/progress-sync';
import type { GameSegment, JudgedEvidence, LessonGame } from '@/lib/game';
import { lessonKey, type LessonSelection } from '@/lib/lessons';
import type { JudgeTasksRequest, JudgeTasksResponse, SessionProgressRequest } from '@/types/conversation';

/** Race a promise with a timeout; resolves to `fallback` when the timeout wins. */
export function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([promise, new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))]);
}

/**
 * Saved progress for the setup screen and the session snapshot. Browser-first:
 * loaded after mount (no SSR mismatch), mirrored to the server only when the
 * optional store is enabled. Every failure is quiet.
 */
export function useSavedProgress() {
  const [history, setHistory] = useState<LocalHistory>(EMPTY_HISTORY);
  const [serverEnabled, setServerEnabled] = useState<boolean | null>(null);
  // The learner's display name as typed (raw while editing; saved normalized). Browser only.
  const [learnerName, setLearnerNameState] = useState('');

  useEffect(() => {
    setHistory(loadHistory());
    setLearnerNameState(loadLearnerName() ?? '');
    let cancelled = false;
    fetch('/api/progress', { credentials: 'same-origin', signal: AbortSignal.timeout(4000) })
      .then((response) => (response.ok ? (response.json() as Promise<ProgressResponse>) : null))
      .then((body) => {
        if (!cancelled && body) setServerEnabled(body.enabled);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  /** Load, sync (bounded by a short timeout) and save; used at session start. */
  const snapshotForSession = useCallback(async (): Promise<LocalHistory> => {
    const local = loadHistory();
    const synced = serverEnabled === false ? local : await withTimeout(syncHistory(local), 1500, local);
    saveHistory(synced);
    setHistory(synced);
    return synced;
  }, [serverEnabled]);

  /** Save a finished session's merged history and mirror it in the background. */
  const commit = useCallback((next: LocalHistory) => {
    saveHistory(next);
    setHistory(next);
    if (serverEnabled === false) return;
    void syncHistory(next).then((merged) => {
      if (merged !== next) {
        saveHistory(merged);
        setHistory(merged);
      }
    });
  }, [serverEnabled]);

  /** Update the typed name and save it (normalized) in the same local store. */
  const setLearnerName = useCallback((name: string) => {
    setLearnerNameState(name);
    saveLearnerName(name);
  }, []);

  /** Clears saved progress and the saved name. */
  const clear = useCallback(async () => {
    clearHistory();
    setLearnerNameState('');
    setHistory({ ...EMPTY_HISTORY, lessons: {}, practiceDays: [], badges: {} });
    if (serverEnabled === false) return;
    try {
      await fetch('/api/progress', { method: 'DELETE', credentials: 'same-origin', signal: AbortSignal.timeout(4000) });
    } catch {
      /* ignore */
    }
  }, [serverEnabled]);

  return { history, serverEnabled: serverEnabled === true, snapshotForSession, commit, clear, learnerName, setLearnerName };
}

export function isHistoryEmpty(history: LocalHistory): boolean {
  return Object.keys(history.lessons).length === 0 && history.practiceDays.length === 0 && Object.keys(history.badges).length === 0;
}

/**
 * After each completed learner turn: report session progress to the optional
 * coach tool and ask the optional task judge about still-open tasks. Fire and
 * forget; at most one judge request in flight; judging stops for the session
 * after the first `available: false`.
 */
export function useTurnReporting({
  active,
  segments,
  selection,
  game,
  channel,
  progressToken,
  onJudged,
}: {
  active: boolean;
  segments: readonly GameSegment[];
  selection: LessonSelection;
  game: LessonGame | null;
  channel: string | null;
  progressToken: string | null;
  onJudged: (items: JudgedEvidence[]) => void;
}) {
  const judgeOff = useRef(false);
  const judgeBusy = useRef(false);
  const lastTurn = useRef<string | null>(null);

  const reset = useCallback(() => {
    judgeOff.current = false;
    judgeBusy.current = false;
    lastTurn.current = null;
  }, []);

  useEffect(() => {
    if (!active || !game) return;
    const segmentIndex = segments.length - 1;
    const current = segments[segmentIndex];
    const completed = current.messages.filter(
      (message) => message.role === 'user' && !message.streaming && message.text.trim() && message.text !== '…',
    );
    const last = completed.at(-1);
    if (!last) return;
    const turnId = `${segmentIndex}:${last.id}`;
    if (turnId === lastTurn.current) return;
    lastTurn.current = turnId;

    if (progressToken && channel) {
      const body: SessionProgressRequest = {
        channel,
        tasks: [game.tasks[0]?.done ?? false, game.tasks[1]?.done ?? false, game.tasks[2]?.done ?? false],
        said: game.cards.filter((card) => card.tier === 'said' || card.tier === 'own' || card.tier === 'again').map((card) => card.index),
      };
      void fetch('/api/session-progress', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${progressToken}` },
        body: JSON.stringify(body),
      }).catch(() => {});
    }

    const open = game.tasks.filter((task) => !task.done).map((task) => task.index);
    if (judgeOff.current || judgeBusy.current || open.length === 0) return;
    judgeBusy.current = true;
    const request: JudgeTasksRequest = {
      practice_language: selection.language,
      level: selection.level,
      lesson_id: selection.lessonId,
      turns: completed.slice(-4).map((message) => ({ id: `${segmentIndex}:${message.id}`, text: message.text.trim() })),
      open_tasks: open,
    };
    const key = lessonKey(selection);
    void fetch('/api/judge-tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    })
      .then((response) => (response.ok ? (response.json() as Promise<JudgeTasksResponse>) : null))
      .then((result) => {
        if (!result) return;
        if (!result.available) {
          judgeOff.current = true;
          return;
        }
        if (result.judged.length) {
          onJudged(result.judged.map(({ task, turnId: id, quote }) => ({ lessonKey: key, task, turnId: id, quote })));
        }
      })
      .catch(() => {})
      .finally(() => {
        judgeBusy.current = false;
      });
  }, [active, segments, selection, game, channel, progressToken, onJudged]);

  return { reset };
}
