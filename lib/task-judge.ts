// Optional model-judged tasks (app/api/judge-tasks). Pure helpers: input caps,
// the instruction, the response schema and the grounding filter, so the rules
// can be checked offline. Deterministic card matching misses valid free-form
// answers; the judge may read a completed learner turn as doing an open task.
// Code then keeps a verdict only if its turn exists, its task is open and its
// quote is a verbatim substring of that turn.
import type { Lesson } from './lessons';

export interface JudgeTurn {
  /** Game turn id (`segmentIndex:messageId`) of a COMPLETED learner turn. */
  id: string;
  text: string;
}

export interface JudgedTask {
  task: 0 | 1 | 2;
  turnId: string;
  quote: string;
}

export interface JudgeTasksRequest {
  practice_language: string;
  level: string;
  lesson_id: string;
  turns: JudgeTurn[];
  open_tasks: number[];
}

export type JudgeTasksResponse = { available: true; judged: JudgedTask[] } | { available: false; reason?: string };

export const JUDGE_LIMITS = { turns: 12, charsPerTurn: 300, idLength: 80 } as const;

/** Well-formed, non-empty turns (most recent kept) and the open task indices; null when malformed. */
export function prepareJudgeInput(turnsRaw: unknown, openRaw: unknown): { turns: JudgeTurn[]; openTasks: (0 | 1 | 2)[] } | null {
  if (!Array.isArray(turnsRaw) || !Array.isArray(openRaw)) return null;
  const openTasks = Array.from(new Set(openRaw)).filter((task): task is 0 | 1 | 2 => task === 0 || task === 1 || task === 2).sort();
  if (openTasks.length !== new Set(openRaw).size) return null;
  const turns: JudgeTurn[] = [];
  for (const entry of turnsRaw) {
    if (!entry || typeof entry !== 'object') return null;
    const { id, text } = entry as Record<string, unknown>;
    if (typeof id !== 'string' || !id || id.length > JUDGE_LIMITS.idLength || typeof text !== 'string') return null;
    const trimmed = text.trim();
    if (trimmed && trimmed !== '…') turns.push({ id, text: trimmed.slice(0, JUDGE_LIMITS.charsPerTurn) });
  }
  return { turns: turns.slice(-JUDGE_LIMITS.turns), openTasks };
}

export function buildJudgeInstruction(languageName: string, lesson: Pick<Lesson, 'title' | 'setting' | 'prompts'>, openTasks: readonly number[]): string {
  return [
    `You check a ${languageName} speaking-practice transcript for an English-speaking beginner. Lesson: "${lesson.title}". Setting: ${lesson.setting}`,
    'Open learner tasks:',
    ...openTasks.map((task) => `- task ${task}: ${lesson.prompts[task]}`),
    `Each learner turn below comes from speech recognition and has an id. Decide only from the learner's words whether a turn accomplishes one of the open tasks in ${languageName}.`,
    'For each task a turn accomplishes, return the task number, the turn id and a short quote copied character for character from that turn. Never paraphrase or invent a quote.',
    'Never judge pronunciation, accent or fluency, and never assign a level. A turn in English does not accomplish a task. When unsure, say no: return nothing for that task.',
  ].join('\n');
}

export const formatJudgeTurns = (turns: readonly JudgeTurn[]) => turns.map(({ id, text }) => `[${id}] Learner: ${text}`).join('\n');

/** JSON Schema for `generationConfig.responseJsonSchema`. */
export const JUDGE_RESPONSE_SCHEMA = {
  type: 'object', additionalProperties: false,
  properties: {
    judged: {
      type: 'array',
      maxItems: 3,
      items: {
        type: 'object', additionalProperties: false,
        properties: { task: { type: 'integer' }, turnId: { type: 'string' }, quote: { type: 'string' } },
        required: ['task', 'turnId', 'quote'],
      },
    },
  },
  required: ['judged'],
} as const;

/** Keep only verdicts for an open task, an existing turn and a verbatim quote from that turn; one per task. */
export function groundJudged(candidate: unknown, turns: readonly JudgeTurn[], openTasks: readonly number[]): JudgedTask[] {
  const list = candidate && typeof candidate === 'object' ? (candidate as { judged?: unknown }).judged : null;
  const kept: JudgedTask[] = [];
  for (const item of Array.isArray(list) ? list : []) {
    if (!item || typeof item !== 'object') continue;
    const { task, turnId, quote } = item as Record<string, unknown>;
    if ((task !== 0 && task !== 1 && task !== 2) || !openTasks.includes(task) || kept.some((entry) => entry.task === task)) continue;
    if (typeof turnId !== 'string' || typeof quote !== 'string') continue;
    const excerpt = quote.trim();
    const turn = turns.find(({ id }) => id === turnId);
    if (!turn || !excerpt || !turn.text.includes(excerpt)) continue;
    kept.push({ task, turnId, quote: excerpt });
  }
  return kept;
}
