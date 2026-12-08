// Server-only vendor construction. No TTS provider keys are used on this branch.
import { CartesiaTTS, CredentialMode, MiniMaxTTS } from 'agora-agents';
import { DEFAULT_TTS_PROVIDER, MANAGED_TTS, type ManagedTtsProvider } from './runtime-profile';

export function buildManagedTts(provider: ManagedTtsProvider = DEFAULT_TTS_PROVIDER) {
  const profile = MANAGED_TTS[provider];
  if (provider === 'cartesia') {
    return new CartesiaTTS({ credentialMode: CredentialMode.Managed, modelId: profile.model, voiceId: profile.voice, sampleRate: 24000 });
  }
  return new MiniMaxTTS({ model: MANAGED_TTS.minimax.model, voiceId: profile.voice });
}
