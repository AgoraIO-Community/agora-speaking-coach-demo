// Shared non-secret defaults. Credentials remain on the server.
// OpenAI Realtime receives and generates audio through Agora (MLLM), with input
// transcription for captions. The recap and optional task judge are separate
// text-only Responses API requests, never stages of the voice pipeline.
export const RUNTIME_PROFILE = {
  pipeline: 'Speech-to-speech (MLLM)',
  mllm: {
    provider: 'OpenAI Realtime',
    vendor: 'openai',
    model: 'gpt-realtime-2.1',
    voice: 'coral',
  },
  recap: {
    provider: 'OpenAI Responses API',
    model: 'gpt-6.1-terra',
  },
} as const;

/** Optional per-language OpenAI voice, otherwise the shared default. */
export function resolveRealtimeVoice(packVoice?: string): string {
  return packVoice?.trim() || RUNTIME_PROFILE.mllm.voice;
}
