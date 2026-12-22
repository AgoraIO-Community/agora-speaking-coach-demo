// The `speak` tool: how target-language speech reaches the learner.
//
// The coach model writes English coaching as its normal reply. Every
// target-language expression goes through a call to `speak` with native-script
// text and its language. Agora's cloud executes the call as an inline REST tool
// against POST /api/coach-speak on this app; the route checks the per-session
// token, validates the text against the session's language pack and asks Agora
// to say it (v3 session speak endpoint, if_busy: queue). The text therefore reaches TTS as
// its own request containing only the practice language.
//
// The route also keeps the accepted lines per channel so the browser can show
// them in the transcript and mark cards even if Agora does not send a
// transcript event for speak broadcasts (not documented either way).
import type { LlmTool } from 'agora-agents';
import type { LanguagePack } from './lessons';
import { RUNTIME_PROFILE } from './runtime-profile';
import { signSessionToken, verifySessionToken } from './coach-tools';
import type { SpokenLine } from './spoken-lines';

export const SPEAK_TOOL_NAME = RUNTIME_PROFILE.speakTool.name;
export const SPEAK_ROUTE = '/api/coach-speak';

export interface SpeakToolConfig {
  baseUrl: string;
  secret: string;
}

/**
 * The speak tool needs this app's public URL (Agora's cloud calls it) and a
 * signing secret. Returns the config or an error message naming the variable.
 */
export function getSpeakToolConfig(env: Readonly<Record<string, string | undefined>> = process.env): SpeakToolConfig | string {
  const secret = env.NEXT_TOOL_TOKEN_SECRET?.trim() || env.NEXT_AGORA_APP_CERTIFICATE?.trim();
  if (!secret) return 'Missing required environment variable: NEXT_AGORA_APP_CERTIFICATE (or NEXT_TOOL_TOKEN_SECRET) to sign speak tool tokens';
  const raw = env.NEXT_PUBLIC_BASE_URL?.trim();
  const hint = " (this app's public https URL, for example an ngrok tunnel; Agora's cloud calls <url>/api/coach-speak for the speak tool, so localhost does not work)";
  if (!raw) return `Missing required environment variable: NEXT_PUBLIC_BASE_URL${hint}`;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('protocol');
    return { baseUrl: url.origin + url.pathname.replace(/\/+$/, ''), secret };
  } catch {
    return `Invalid NEXT_PUBLIC_BASE_URL${hint}`;
  }
}

// --- Tokens. The speak token binds channel AND language, so a token issued for a
// Greek session cannot voice another language on that channel. ---
const speakSubject = (channel: string, language: string) => `${channel}|${language}`;

export function signSpeakToken(secret: string, channel: string, language: string, expiresAt: number): string {
  return signSessionToken(secret, 'speak', speakSubject(channel, language), expiresAt);
}

export function verifySpeakToken(secret: string, channel: string, language: string, token: string | null | undefined, now = Date.now()): boolean {
  return verifySessionToken(secret, 'speak', speakSubject(channel, language), token, now);
}

/** The browser's token for reading this channel's spoken lines. */
export function signSpeechReadToken(secret: string, channel: string, expiresAt: number): string {
  return signSessionToken(secret, 'speech', channel, expiresAt);
}

export function verifySpeechReadToken(secret: string, channel: string, token: string | null | undefined, now = Date.now()): boolean {
  return verifySessionToken(secret, 'speech', channel, token, now);
}

/**
 * The inline REST tool in the SDK's `LlmTool` shape. The model sees `text` and
 * `language`; `language` is an enum of exactly the session's practice language.
 * The token is a constant header (Agora does not pass header values to the
 * model); `{{args.*}}` fill the POST body.
 */
export function buildSpeakTool(config: SpeakToolConfig, pack: LanguagePack, channel: string, token: string): LlmTool {
  const { maxChars } = RUNTIME_PROFILE.speakTool;
  return {
    type: 'function',
    function: {
      name: SPEAK_TOOL_NAME,
      description: `Say ${pack.name} words aloud to the learner with a native ${pack.name} voice. Use it for every ${pack.name} expression, model line, correction or in-character line, and never write ${pack.name} in your normal reply. The text is spoken right after your current reply ends, so put any English lead-in in your reply before calling it. One call per turn, at most ${maxChars} characters, ${pack.name} only, in its own script, never romanized and never mixed with English.`,
      parameters: {
        type: 'object',
        properties: {
          text: { type: 'string', description: `Only the ${pack.name} text to say, in ${pack.name} script with normal punctuation. No English, no romanization, no quotes or labels.`, maxLength: maxChars },
          language: { type: 'string', enum: [pack.id], description: `Language code of the text: always "${pack.id}" (${pack.name}).` },
        },
        required: ['text', 'language'],
      },
    },
    execution: { mode: 'sync' },
    server: {
      method: 'POST',
      url: `${config.baseUrl}${SPEAK_ROUTE}?channel=${encodeURIComponent(channel)}&lang=${encodeURIComponent(pack.id)}`,
      headers: { Authorization: `Bearer ${token}` },
      body: { text: '{{args.text}}', language: '{{args.language}}', tool_call_id: '{{tool_call_id}}' },
      timeout_ms: 5000,
    },
  };
}

// --- Validation (pure). ---
export type SpeakValidation = { ok: true; text: string } | { ok: false; error: string };

const LETTER = /\p{L}/u;
const NON_LATIN_LETTER = /(?![\p{Script=Latin}])\p{L}/u;

/**
 * Accepts only short text in the session's language. Whitespace (including
 * newlines) collapses to single spaces. For packs written in a non-Latin script
 * (those with a reading aid) at least one letter must be in a non-Latin script,
 * which rejects romanization; a Latin learner name inside native text is fine.
 * Latin-script packs cannot be told apart from English by script, so the
 * prompt carries that rule.
 */
export function validateSpeakText(pack: LanguagePack, text: unknown, language: unknown): SpeakValidation {
  const { maxChars, maxBytes } = RUNTIME_PROFILE.speakTool;
  if (language !== pack.id) return { ok: false, error: `language must be "${pack.id}" (${pack.name}) for this session.` };
  if (typeof text !== 'string') return { ok: false, error: 'text must be a string.' };
  const clean = text.replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean || !LETTER.test(clean)) return { ok: false, error: `text is empty. Send the ${pack.name} words to say.` };
  if ([...clean].length > maxChars) return { ok: false, error: `text is longer than ${maxChars} characters. Say one short ${pack.name} expression or line per call.` };
  if (new TextEncoder().encode(clean).length > maxBytes) return { ok: false, error: `text is too long. Say one short ${pack.name} expression or line per call.` };
  if (pack.readingAid && !NON_LATIN_LETTER.test(clean)) return { ok: false, error: `text must be written in ${pack.name} script, not romanized.` };
  return { ok: true, text: clean };
}

// --- Per-channel registry: the running agent and the lines it was asked to say.
// In-memory, like the progress tool: one Next.js process (dev, `next start`,
// Docker). A multi-instance serverless host may route the tool call to another
// instance; the route then finds the agent through Agora's list endpoint, but
// the browser's transcript fallback may miss lines. ---
export type { SpokenLine };

interface SpeakSession {
  agentId: string | null;
  expiresAt: number;
  nextSeq: number;
  lines: SpokenLine[];
}

export const SPEAK_LIMITS = { sessions: 500, linesPerChannel: 100 } as const;
const store: Map<string, SpeakSession> = ((globalThis as { __coachSpeakSessions?: Map<string, SpeakSession> }).__coachSpeakSessions ??= new Map<string, SpeakSession>());

function prune(now: number) {
  for (const [channel, entry] of store) if (entry.expiresAt <= now) store.delete(channel);
  while (store.size > SPEAK_LIMITS.sessions) store.delete(store.keys().next().value!);
}

function entryFor(channel: string, expiresAt: number): SpeakSession {
  let entry = store.get(channel);
  if (!entry) {
    entry = { agentId: null, expiresAt, nextSeq: 1, lines: [] };
    store.set(channel, entry);
  }
  return entry;
}

/** Called by the invite route after the agent started. A lesson switch replaces the agent; sequence numbers keep growing. */
export function registerSpeakAgent(channel: string, agentId: string, expiresAt: number, now = Date.now()) {
  prune(now);
  const entry = entryFor(channel, expiresAt);
  entry.agentId = agentId;
  entry.expiresAt = Math.max(entry.expiresAt, expiresAt);
}

export function getSpeakAgent(channel: string, now = Date.now()): string | null {
  prune(now);
  return store.get(channel)?.agentId ?? null;
}

export function recordSpokenLine(channel: string, agentId: string, text: string, language: string, now = Date.now(), expiresAt = now + 15 * 60 * 1000): SpokenLine {
  prune(now);
  const entry = entryFor(channel, expiresAt);
  const line: SpokenLine = { seq: entry.nextSeq++, agentId, text, language, at: now };
  entry.lines.push(line);
  if (entry.lines.length > SPEAK_LIMITS.linesPerChannel) entry.lines.splice(0, entry.lines.length - SPEAK_LIMITS.linesPerChannel);
  return line;
}

/** Lines after `after` (exclusive), oldest first. */
export function readSpokenLines(channel: string, after = 0, now = Date.now()): SpokenLine[] {
  prune(now);
  return (store.get(channel)?.lines ?? []).filter((line) => line.seq > after);
}

/** Test hook. */
export function clearSpeakSessions() {
  store.clear();
}
