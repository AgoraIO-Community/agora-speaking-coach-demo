// Shared non-secret defaults. Credentials remain on the server.
// OpenAI GPT-Live receives and generates audio through Agora (MLLM).
// The adapter has no input-transcription setting; use only real RTM turns.
// The recap and optional task judge are separate
// text-only Responses API requests, never stages of the voice pipeline.
export const RUNTIME_PROFILE = {
  pipeline: 'Speech-to-speech (MLLM)',
  mllm: {
    provider: 'OpenAI GPT-Live',
    vendor: 'openai_gpt_live',
    model: 'gpt-live-1.1',
    voice: 'marin',
  },
  recap: {
    provider: 'OpenAI Responses API',
    model: 'gpt-6.1-terra',
  },
} as const;

/** Optional per-language OpenAI voice, otherwise the shared default. */
export function resolveLiveVoice(packVoice?: string): string {
  return packVoice?.trim() || RUNTIME_PROFILE.mllm.voice;
}
