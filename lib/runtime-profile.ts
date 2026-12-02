// Shared non-secret configuration. The server consumes these exact values and the
// browser may display them. Credentials live only in server environment variables.
//
// Voice practice is a cascading pipeline through Agora Conversational AI:
//   Agora ARES speech recognition (English + the practice language only)
//   → a text model (English coaching text, plus `speak` tool calls)
//   → Gemini TTS (one voice per session).
//
// Target-language words never travel inside the English reply. The model calls
// the `speak` tool with native-script text and its language; this app's
// /api/coach-speak route validates it and asks Agora to say exactly that text
// (the agent "speak" REST endpoint, APPEND priority). Every target-language
// utterance therefore reaches TTS as its own request containing only that
// language, and Gemini TTS detects the language from the text, instead of one
// voice code-switching inside an English sentence.
//
// There is deliberately no MLLM/cascade switch: Agora's speak endpoint is not
// supported with an MLLM configuration, so the speech-to-speech path cannot use
// this mechanism, and keeping both would double the request shapes to verify.
// The text model IS switchable (LLM_PROVIDERS below) because comparing models
// on the same pipeline is a planned evaluation.
//
// The written end-of-session recap is a separate text request to the Gemini API
// from app/api/recap; NEXT_GEMINI_RECAP_MODEL overrides its model. One Gemini API
// key (NEXT_GEMINI_API_KEY) serves the Gemini LLM, Gemini TTS and the recap.

/**
 * Text models that can drive the coach, all configured through Agora's own
 * LLM integrations (no proxy). Select with NEXT_LLM_PROVIDER (default gemini);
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
    /** agora-agents `OpenAI` class, bring-your-own key: `style: "openai"`. */
    sdkClass: 'OpenAI',
    style: 'openai',
    model: 'gpt-6-luna',
    envKey: 'NEXT_OPENAI_API_KEY',
    url: 'https://api.openai.com/v1/chat/completions',
    note: "OpenAI's most efficient current model; reasoning_effort 'none' keeps first-token latency low.",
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
export const DEFAULT_LLM_PROVIDER: LlmProviderId = 'gemini';

export function isLlmProviderId(value: unknown): value is LlmProviderId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(LLM_PROVIDERS, value);
}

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
  tts: {
    provider: 'Google Gemini TTS',
    vendor: 'gemini',
    /** agora-agents `GeminiTTSModels.Flash38` (verify:scenario keeps them equal). */
    model: 'gemini-3.8-flash-tts',
    /**
     * Default prebuilt voice for every language (the voice the Gemini Live build
     * used). A pack may set `voice`. Google's prebuilt voices are not tied to a
     * language; the language is detected from each request's text.
     */
    voice: 'Aoede',
    /**
     * Gemini TTS `style`: delivery only. Google advises against using style for
     * accents, so it says nothing about accent or language.
     */
    style: 'A warm, patient teacher. Clear and unhurried, friendly but not theatrical.',
  },
  speakTool: {
    name: 'speak',
    /** Characters after whitespace is collapsed. Lesson expressions and dialogue lines are far shorter. */
    maxChars: 160,
    /** Agora's speak endpoint accepts at most 512 bytes of text; keep a margin. */
    maxBytes: 500,
    /** APPEND: Agora says it after the current agent turn ends, so the target language comes last in a turn. */
    priority: 'APPEND',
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

/** Gemini TTS voice for a session: the pack's own voice, else the shared default. */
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
