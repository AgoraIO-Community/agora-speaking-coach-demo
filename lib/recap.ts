// Pure helpers for the written end-of-session recap (app/api/recap). No network
// or credentials here, so the grounding rules can be checked offline.
//
// The model suggests a strength and up to two improvements; code then enforces
// grounding: an improvement survives only if its quote is a verbatim substring
// of a real learner turn that was sent.

export interface RecapTurn {
  role: 'user' | 'agent';
  text: string;
}

export interface RecapImprovement {
  /** Verbatim excerpt of an actual learner turn. */
  quote: string;
  suggestion: string;
}

export type RecapResult =
  | { available: true; strength: string; improvements: RecapImprovement[] }
  | { available: false; reason: string };

export const RECAP_LIMITS = { turns: 80, charsPerTurn: 400, totalChars: 12000, improvements: 2 } as const;

export const NOT_ENOUGH_EVIDENCE: RecapResult = {
  available: false,
  reason: 'Not enough evidence for personal feedback: no learner turns were transcribed in this session.',
};

/**
 * Keeps well-formed, non-empty turns and caps input size, preferring the most
 * recent turns. Returns the turns that would be shown to the model.
 */
export function prepareTranscript(raw: unknown): RecapTurn[] {
  if (!Array.isArray(raw)) return [];
  const turns: RecapTurn[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const { role, text } = entry as Record<string, unknown>;
    if ((role !== 'user' && role !== 'agent') || typeof text !== 'string') continue;
    const trimmed = text.trim();
    if (!trimmed || trimmed === '…') continue;
    turns.push({ role, text: trimmed.slice(0, RECAP_LIMITS.charsPerTurn) });
  }
  const kept: RecapTurn[] = [];
  let total = 0;
  for (let index = turns.length - 1; index >= 0 && kept.length < RECAP_LIMITS.turns; index--) {
    total += turns[index].text.length;
    if (total > RECAP_LIMITS.totalChars) break;
    kept.unshift(turns[index]);
  }
  return kept;
}

export function learnerTurns(turns: RecapTurn[]): string[] {
  return turns.filter(({ role }) => role === 'user').map(({ text }) => text);
}

export function buildRecapInstruction(languageName: string): string {
  return [
    `You write a short recap of a ${languageName} speaking practice session for an English-speaking learner. Write in English.`,
    'The transcript comes from speech recognition. Lines marked "Learner:" are what the learner said; lines marked "Coach:" are the coach.',
    'Return one specific strength the learner showed and at most two improvements.',
    'Each improvement must quote, character for character, a short excerpt of one Learner line, and give one concrete suggestion with a natural alternative. Never quote the coach and never invent or paraphrase a quote. If no learner line needs improvement, return an empty list.',
    'Feedback is based on recognized text only: do not score or comment on pronunciation, accent or fluency, and never assign the learner a CEFR, ACTFL, JLPT, TOPIK or any other level.',
  ].join('\n');
}

export function formatTranscript(turns: RecapTurn[]): string {
  return turns.map(({ role, text }) => `${role === 'user' ? 'Learner' : 'Coach'}: ${text}`).join('\n');
}

/** JSON Schema for the OpenAI Responses `text.format.schema`. */
export const RECAP_RESPONSE_SCHEMA = {
  type: 'object', additionalProperties: false,
  properties: {
    strength: { type: 'string' },
    improvements: {
      type: 'array',
      maxItems: RECAP_LIMITS.improvements,
      items: {
        type: 'object', additionalProperties: false,
        properties: { quote: { type: 'string' }, suggestion: { type: 'string' } },
        required: ['quote', 'suggestion'],
      },
    },
  },
  required: ['strength', 'improvements'],
} as const;

/**
 * Enforces grounding on a model candidate: drops improvements whose quote is not
 * a verbatim substring of an actual learner turn, removes duplicates and caps the
 * list. Returns unavailable when the candidate is malformed.
 */
export function groundRecap(candidate: unknown, turns: string[]): RecapResult {
  if (!candidate || typeof candidate !== 'object') return { available: false, reason: 'The recap model returned no usable result.' };
  const { strength, improvements } = candidate as Record<string, unknown>;
  if (typeof strength !== 'string' || !strength.trim()) return { available: false, reason: 'The recap model returned no usable result.' };
  const grounded: RecapImprovement[] = [];
  for (const item of Array.isArray(improvements) ? improvements : []) {
    if (grounded.length >= RECAP_LIMITS.improvements) break;
    if (!item || typeof item !== 'object') continue;
    const { quote, suggestion } = item as Record<string, unknown>;
    if (typeof quote !== 'string' || typeof suggestion !== 'string') continue;
    const excerpt = quote.trim();
    if (!excerpt || !suggestion.trim()) continue;
    if (!turns.some((turn) => turn.includes(excerpt))) continue;
    if (grounded.some((existing) => existing.quote === excerpt)) continue;
    grounded.push({ quote: excerpt, suggestion: suggestion.trim() });
  }
  return { available: true, strength: strength.trim(), improvements: grounded };
}
