// Cascading experiment: managed ARES → managed GPT-4.1 mini → managed TTS.
// MiniMax is the default; NEXT_PUBLIC_TTS_PROVIDER=cartesia selects the comparison.
// The separate recap still uses NEXT_GEMINI_API_KEY.

/**
 * Text models that can drive the coach, all configured through Agora's own
 * LLM integrations (no proxy). Select with NEXT_LLM_PROVIDER (default openai);
 * NEXT_LLM_MODEL optionally overrides the model for an evaluation run.
 * Model ids were taken from each vendor's model list and Agora's provider pages
 * in November 2026; none has been exercised in a live session from this code.
 */
export const LLM_PROVIDERS = {
  gemini: {
    label: 'Google Gemini',
    /** agora-agents `Gemini` class: `style: "gemini"`, key in the streamGenerateContent URL. */
    sdkClass: 'Gemini',
    style: 'gemini',
    model: 'gemini-3.6-flash',
    envKey: 'NEXT_GEMINI_API_KEY',
    url: null,
    note: "Agora's Gemini LLM page uses gemini-3.6-flash; tool calls use Gemini's native function-calling format.",
  },
  openai: {
    label: 'OpenAI',
    /** agora-agents `OpenAI` managed preset; the default uses no provider key. */
    sdkClass: 'OpenAI',
    style: 'openai',
    model: 'gpt-4.1-mini',
    envKey: 'NEXT_OPENAI_API_KEY',
    url: 'https://api.openai.com/v1/chat/completions',
    note: "Agora-managed GPT-4.1 mini; no provider key, reasoning or service-tier parameters.",
  },
  anthropic: {
    label: 'Anthropic Claude',
    /** agora-agents `Anthropic` class: `style: "anthropic"`, Messages API, anthropic-version header, max_tokens required. */
    sdkClass: 'Anthropic',
    style: 'anthropic',
    model: 'claude-haiku-5-5',
    envKey: 'NEXT_ANTHROPIC_API_KEY',
    url: 'https://api.anthropic.com/v1/messages',
    note: "Anthropic's fastest current model.",
  },
  xai: {
    label: 'xAI Grok',
    /** No dedicated class: agora-agents `OpenAI` class with xAI's OpenAI-compatible URL and `vendor: "xai"`, as on Agora's xAI page. */
    sdkClass: 'OpenAI',
    style: 'openai',
    model: 'grok-4.20-0309-non-reasoning',
    envKey: 'NEXT_XAI_API_KEY',
    url: 'https://api.x.ai/v1/chat/completions',
    note: "xAI's only non-reasoning text model in its model list.",
  },
} as const;

export type LlmProviderId = keyof typeof LLM_PROVIDERS;
export const LLM_PROVIDER_IDS = Object.keys(LLM_PROVIDERS) as LlmProviderId[];
export const DEFAULT_LLM_PROVIDER: LlmProviderId = 'openai';

export function isLlmProviderId(value: unknown): value is LlmProviderId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(LLM_PROVIDERS, value);
}

export const MANAGED_TTS = {
  minimax: { provider: 'MiniMax (Agora managed)', vendor: 'minimax', model: 'speech-2.8-turbo', voice: 'English_captivating_female1' },
  cartesia: { provider: 'Cartesia (Agora managed)', vendor: 'cartesia', model: 'sonic-3.6', voice: '694f9389-aac1-45b6-b726-9d9369183238' },
} as const;
export type ManagedTtsProvider = keyof typeof MANAGED_TTS;
export const DEFAULT_TTS_PROVIDER: ManagedTtsProvider = process.env.NEXT_PUBLIC_TTS_PROVIDER === 'cartesia' ? 'cartesia' : 'minimax';

export const RUNTIME_PROFILE = {
  pipeline: 'Cascading (STT → LLM → TTS) with a speak tool',
  stt: {
    provider: 'Agora ARES',
    vendor: 'ares',
    /** The coach guides in English, so English is a candidate language in every session. */
    guidanceLocale: 'en-US',
  },
  llm: {
    maxTokens: 400,
    temperature: 0.6,
    maxHistory: 60,
  },
  tts: MANAGED_TTS[DEFAULT_TTS_PROVIDER],
  speakTool: {
    name: 'speak',
    /** Characters after whitespace is collapsed. Lesson expressions and dialogue lines are far shorter. */
    maxChars: 160,
    /** Agora's speak endpoint accepts at most 512 bytes of text; keep a margin. */
    maxBytes: 500,
    /** queue (v3 `:speak` if_busy): Agora says it after the current agent turn ends, so the target language comes last in a turn. */
    ifBusy: 'queue',
  },
  turnDetection: {
    /** Audio kept from before detected speech, so short answers are not clipped (Agora's documented default). */
    prefixPaddingMs: 800,
    /** Silence that ends a learner turn. Beginners pause inside a phrase. */
    silenceDurationMs: 1200,
    /** Speech needed before the learner interrupts the coach. */
    interruptDurationMs: 160,
  },
  recap: {
    provider: 'Google Gemini API',
    model: 'gemini-3.5-flash-lite',
  },
} as const;

/** Managed TTS voice for a session: the pack's own voice, else the shared default. */
export function resolveTtsVoice(packVoice?: string): string {
  return packVoice?.trim() || RUNTIME_PROFILE.tts.voice;
}

/**
 * ARES candidate languages for a session: English guidance plus the practice
 * language, in that order. A hard limit: no open language detection.
 */
export function recognitionLanguages(practiceLocale: string): string[] {
  return [...new Set<string>([RUNTIME_PROFILE.stt.guidanceLocale, practiceLocale])];
}
