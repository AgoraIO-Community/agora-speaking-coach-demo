// Shared non-secret configuration. The server consumes these exact values and the
// browser may display them. Credentials live only in server environment variables.
//
// Voice practice is speech-to-speech: Gemini Live (via Agora Conversational AI)
// hears the learner's audio and speaks the coach's reply directly. There is no
// separate STT, LLM or TTS stage; transcripts come from Gemini's own input and
// output transcription events. `mllm.model` equals the agora-agents
// `GeminiLiveModels.Live38` constant, kept as a literal so client components can
// import this file without bundling the server SDK (verify:scenario asserts the
// two stay equal). The server reads an optional NEXT_GEMINI_LIVE_MODEL override.
//
// The written end-of-session recap is a separate text request to the Gemini API
// from app/api/recap; NEXT_GEMINI_RECAP_MODEL overrides its model.
export const RUNTIME_PROFILE = {
  pipeline: 'Speech-to-speech (MLLM)',
  mllm: {
    provider: 'Google Gemini Live',
    vendor: 'gemini',
    model: 'models/gemini-3.8-live',
    voice: 'Aoede',
  },
  recap: {
    provider: 'Google Gemini API',
    model: 'gemini-3.5-flash-lite',
  },
} as const;

/**
 * Gemini Live voice for a session: the language pack's own voice, else the
 * shared default. Agora documents Aoede, Puck, Charon, Kore, Fenrir,
 * Leda, Orus and Zephyr; other Google voice names are unconfirmed through Agora.
 */
export function resolveGeminiVoice(packVoice?: string): string {
  return packVoice?.trim() || RUNTIME_PROFILE.mllm.voice;
}
