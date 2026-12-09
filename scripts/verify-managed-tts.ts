import assert from 'node:assert/strict';
import { Agent, AgoraClient, Area, AresSTT } from 'agora-agents';
import { buildManagedTts } from '../lib/tts-providers';
import { buildLlm, resolveLlmSelection } from '../lib/llm-providers';

async function main() {
  const selected = resolveLlmSelection({});
  assert.equal(typeof selected, 'object');
  if (typeof selected === 'string') throw new Error(selected);
  assert.equal(selected.provider, 'openai');
  assert.equal(selected.model, 'gpt-4.1-mini');
  assert.equal(selected.apiKey, '');
  assert.deepEqual(resolveLlmSelection({ NEXT_OPENAI_API_KEY: 'stale-key-must-not-leak' }), selected);
  for (const provider of ['minimax', 'cartesia'] as const) {
    let captured: { asr: {vendor?: string}; llm: {api_key?: string; params: Record<string, unknown>}; tts: {vendor?: string; credential_mode?: string; params?: Record<string, unknown>} } | undefined;
    let preset: string | undefined;
    const client = new AgoraClient({ area: Area.US, appId: 'a'.repeat(32), appCertificate: 'b'.repeat(32), fetch: async (_url, init) => {
      const body = JSON.parse(String(init?.body));
      captured = body.properties;
      preset = body.preset;
      return new Response(JSON.stringify({ agent_id: 'mock' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    } });
    const agent = new Agent({ client }).withStt(new AresSTT()).withLlm(buildLlm(selected, { systemPrompt: 'Test only', greeting: 'Hello', failureMessage: 'Retry', tools: [] })).withTts(buildManagedTts(provider));
    await agent.createSession({ name: 'test', channel: 'test', agentUid: '1234', remoteUids: ['5678'], token: 'mock' }).start();
    assert.ok(captured);
    assert.equal(captured.asr.vendor, 'ares');
    assert.equal(captured.llm.params.model, undefined, 'Managed model is encoded in the preset');
    assert.equal(captured.llm.api_key, undefined);
    assert.ok(preset?.includes('openai_gpt_4_1_mini'), 'Managed LLM preset must be serialized alongside managed TTS');
    assert.equal(captured.llm.params.reasoning_effort, undefined);
    assert.equal(captured.llm.params.service_tier, undefined);
    assert.equal(captured.llm.params.max_tokens, 400);
    assert.equal(captured.tts.vendor, provider);
    if (provider === 'minimax') assert.ok(preset?.includes('minimax_speech_2_8_turbo')); 
    if (provider === 'cartesia') assert.equal(captured.tts.credential_mode, 'managed');
    assert.equal(captured.tts.params?.key, undefined);
    assert.equal(captured.tts.params?.api_key, undefined);
    console.log(provider, JSON.stringify(captured.tts));
  }
}
void main().catch((error) => { console.error(error); process.exitCode = 1; });
