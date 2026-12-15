// EXPERIMENTAL and UNVERIFIED: a read-only coach tool for live lesson progress.
//
// Goal: the coach's end-of-round cheer agrees with the on-screen stars. The
// browser reports task/card progress to /api/session-progress; the coach may
// call `get_lesson_progress`, an inline REST tool that Agora's cloud executes
// against the same route, beside the always-on `speak` tool (lib/speak-tool.ts).
// Not tested in a live session. Off unless NEXT_COACH_TOOLS=1 and a public base
// URL (NEXT_PUBLIC_BASE_URL) are set; then only the speak tool is attached.
// The HMAC session tokens below are shared with the speak tool.
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { LlmTool } from 'agora-agents';
import { PROGRESS_TOOL_NAME } from './agent-config';
import { getLesson, type LessonSelection } from './lessons';

export interface CoachToolsConfig {
  baseUrl: string;
  secret: string;
}

/** Tool mode settings, or null when off (the default). Never throws. */
export function getCoachToolsConfig(env: Readonly<Record<string, string | undefined>> = process.env): CoachToolsConfig | null {
  if (env.NEXT_COACH_TOOLS?.trim() !== '1') return null;
  const secret = env.NEXT_TOOL_TOKEN_SECRET?.trim() || env.NEXT_AGORA_APP_CERTIFICATE?.trim();
  const raw = env.NEXT_PUBLIC_BASE_URL?.trim();
  if (!secret || !raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return { baseUrl: url.origin + url.pathname.replace(/\/+$/, ''), secret };
  } catch {
    return null;
  }
}

// --- Tokens: HMAC over purpose + channel + expiry; purposes cannot stand in for each other. ---
// 'browser'/'tool': the progress tool below. 'speak': Agora's speak tool call (lib/speak-tool.ts). 'speech': the browser reading spoken lines.
export type TokenPurpose = 'browser' | 'tool' | 'speak' | 'speech';
/** Tokens outlive the ten-minute session a little. */
export const SESSION_TOKEN_TTL_MS = 15 * 60 * 1000;

const mac = (secret: string, purpose: TokenPurpose, channel: string, expiresAt: number) =>
  createHmac('sha256', secret).update(`speaking-coach:${purpose}:${channel}:${expiresAt}`).digest('base64url');

export function signSessionToken(secret: string, purpose: TokenPurpose, channel: string, expiresAt: number): string {
  return `${expiresAt}.${mac(secret, purpose, channel, expiresAt)}`;
}

/** Constant-time verification; rejects wrong purpose, channel, signature or an expired token. */
export function verifySessionToken(secret: string, purpose: TokenPurpose, channel: string, token: string | null | undefined, now = Date.now()): boolean {
  if (!token) return false;
  const [rawExpiry, signature, extra] = token.split('.');
  const expiresAt = Number(rawExpiry);
  if (extra !== undefined || !signature || !Number.isSafeInteger(expiresAt) || expiresAt <= now) return false;
  const expected = Buffer.from(mac(secret, purpose, channel, expiresAt));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export const bearer = (header: string | null) => (header?.startsWith('Bearer ') ? header.slice(7).trim() : null);

/**
 * The inline REST tool, in the SDK's `LlmTool` shape: `type: 'function'`,
 * `function.{name, description, parameters}` and `server.{method, url,
 * headers, timeout_ms}`. The per-session tool token is a constant header
 * (header values may be constants or one placeholder; no `{{args.*}}`).
 */
export function buildProgressTool(config: CoachToolsConfig, channel: string, toolToken: string): LlmTool {
  return {
    type: 'function',
    function: {
      name: PROGRESS_TOOL_NAME,
      description: 'Read which of the three learner tasks the learner has completed so far, according to the on-screen transcript evidence, and which lesson expressions they have said. Takes no arguments.',
      parameters: { type: 'object', properties: {} },
    },
    execution: { mode: 'sync' },
    server: {
      method: 'GET',
      url: `${config.baseUrl}/api/session-progress?channel=${encodeURIComponent(channel)}`,
      headers: { Authorization: `Bearer ${toolToken}` },
      timeout_ms: 3000,
    },
  };
}

// --- Live session progress: a small in-memory TTL map keyed by channel. ---
interface SessionEntry {
  selection: LessonSelection;
  expiresAt: number;
  tasks: [boolean, boolean, boolean];
  said: number[];
}

export const SESSION_PROGRESS_LIMITS = { entries: 500 } as const;
const store: Map<string, SessionEntry> = ((globalThis as { __coachSessionProgress?: Map<string, SessionEntry> }).__coachSessionProgress ??= new Map<string, SessionEntry>());

function prune(now: number) {
  for (const [channel, entry] of store) if (entry.expiresAt <= now) store.delete(channel);
  while (store.size > SESSION_PROGRESS_LIMITS.entries) store.delete(store.keys().next().value!);
}

/** Called by the invite route: the lesson running on this channel. Replaces any earlier entry. */
export function registerSession(channel: string, selection: LessonSelection, expiresAt: number, now = Date.now()) {
  store.delete(channel);
  store.set(channel, { selection, expiresAt, tasks: [false, false, false], said: [] });
  prune(now);
}

/** Browser report. Values only grow within a session (monotonic, like the game engine). */
export function updateSessionProgress(channel: string, tasks: readonly boolean[], said: readonly number[], now = Date.now()): boolean {
  prune(now);
  const entry = store.get(channel);
  if (!entry) return false;
  const size = getLesson(entry.selection).vocabulary.length;
  entry.tasks = entry.tasks.map((done, index) => done || tasks[index] === true) as SessionEntry['tasks'];
  entry.said = Array.from(new Set([...entry.said, ...said.filter((index) => Number.isInteger(index) && index >= 0 && index < size)])).sort((a, b) => a - b);
  return true;
}

/** What the tool returns: tiny and readable by the model. */
export function readSessionProgress(channel: string, now = Date.now()): { tasks_done: boolean[]; all_tasks_done: boolean; expressions_said: string[] } | null {
  prune(now);
  const entry = store.get(channel);
  if (!entry) return null;
  const vocabulary = getLesson(entry.selection).vocabulary;
  return { tasks_done: [...entry.tasks], all_tasks_done: entry.tasks.every(Boolean), expressions_said: entry.said.map((index) => vocabulary[index].text) };
}

/** Test hook. */
export function clearSessionProgress() {
  store.clear();
}
