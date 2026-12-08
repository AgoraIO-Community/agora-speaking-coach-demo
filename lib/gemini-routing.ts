import { RUNTIME_PROFILE } from './runtime-profile';
import { createPreviewRoute, PreviewFeatures, type AgoraClient } from 'agora-agents';

/** Fresh clients (such as stop in a separate serverless request) need the same
 * route as the SDK's model-aware AgentSession used for start. */
export async function stopGeminiAgent(client: AgoraClient, agentId: string) {
  const model = process.env.NEXT_GEMINI_LIVE_MODEL || RUNTIME_PROFILE.mllm.model;
  if (model === 'gemini-4-live' || model === 'gemini-4-live-translate') {
    await createPreviewRoute(client, [PreviewFeatures.Gemini]).agents.stop({
      appid: client.appId, agentId,
    });
    return;
  }
  await client.stopAgent(agentId);
}
