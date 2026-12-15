// Browser-safe: lines the coach said through the `speak` tool, and how they
// join the on-screen transcript.
//
// Agora documents that a speak broadcast goes through the TTS module, but not
// whether it emits a transcript event over RTM. The server therefore records
// every accepted speak line (GET /api/coach-speak), and the browser merges them
// into the transcript as coach turns unless the RTM transcript already shows the
// same text. Either way the line appears once, in native script, and the card
// matcher in lib/progress.ts sees it as coach speech ("Coach said it").
import type { IMessageListItem } from 'agora-agent-uikit';

export interface SpokenLine {
  seq: number;
  agentId: string;
  text: string;
  language: string;
  /** Server time (ms) the line was accepted. */
  at: number;
}

/** Turn ids of merged lines live far below real turn ids, so they never collide. */
export const SPOKEN_TURN_ID_BASE = -1_000_000;

// Compare ignoring case, punctuation and spacing (all scripts).
const comparable = (text: string) => text.toLocaleLowerCase().normalize('NFC').replace(/[\p{P}\p{S}\s]+/gu, '');

/** An RTM coach turn this much older than a spoken line cannot be its transcript. */
export const SPOKEN_MATCH_WINDOW_MS = 5000;

/**
 * Inserts each spoken line as a completed coach message after the last message
 * that is not later than it, unless a coach message from the RTM transcript
 * (completed, or the in-progress one passed as `inProgress`) that is not older
 * than the line already contains its text. Pure and order-stable: the input
 * list is not changed, lines are deduplicated by `seq`, and only lines of
 * `agentId` count.
 */
export function mergeSpokenLines(
  messages: readonly IMessageListItem[],
  lines: readonly SpokenLine[],
  agentUid: number,
  agentId: string | undefined,
  inProgress: IMessageListItem | null = null,
): IMessageListItem[] {
  if (!agentId || lines.length === 0) return [...messages];
  const coach = [...messages, ...(inProgress ? [inProgress] : [])].filter((message) => message.uid === agentUid);
  const seen = new Set<number>();
  const pending = lines
    .filter((line) => line.agentId === agentId && !seen.has(line.seq) && seen.add(line.seq))
    .filter((line) => {
      const key = comparable(line.text);
      if (!key) return false;
      return !coach.some((message) =>
        (message.createdAt === undefined || message.createdAt >= line.at - SPOKEN_MATCH_WINDOW_MS)
        && comparable(message.text ?? '').includes(key));
    })
    .sort((a, b) => a.seq - b.seq);
  const result = [...messages];
  for (const line of pending) {
    const item: IMessageListItem = {
      turn_id: SPOKEN_TURN_ID_BASE - line.seq,
      uid: agentUid,
      text: line.text,
      status: 1 as IMessageListItem['status'],
      createdAt: line.at,
    };
    let index = result.length;
    while (index > 0) {
      const previous = result[index - 1].createdAt;
      if (previous === undefined || previous <= line.at) break;
      index -= 1;
    }
    result.splice(index, 0, item);
  }
  return result;
}
