import assert from 'node:assert/strict';
import { Agent, AgoraClient, AresSTT } from 'agora-agents';
import { buildManagedTts } from '../lib/tts-providers';
import { buildLlm, resolveLlmSelection } from '../lib/llm-providers';
import { MANAGED_TTS } from '../lib/runtime-profile';

type Module = { vendor?: string; model?: string; credential?: { mode?: string; fields?: Record<string, unknown> }; params?: Record<string, unknown> };

async function main() {
  const selected = resolveLlmSelection({});
  assert.equal(typeof selected, 'object');
  if (typeof selected === 'string') throw new Error(selected);
  assert.equal(selected.provider, 'openai');
  assert.equal(selected.model, 'gpt-4.1-mini');
  assert.equal(selected.apiKey, '');
  assert.deepEqual(resolveLlmSelection({ NEXT_OPENAI_API_KEY: 'stale-key-must-not-leak' }), selected);
  for (const provider of ['minimax', 'cartesia'] as const) {
    let captured: { asr: Module; llm: Module; tts: Module } | undefined;
    // Intercept the v3 session start (POST /sessions/ephemeral) and read the serialized pipeline.
    const client = new AgoraClient({ appId: 'a'.repeat(32), appCertificate: 'b'.repeat(32), fetch: async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      assert.match(new URL(url).pathname, /\/sessions\/ephemeral$/);
      captured = JSON.parse(String(init?.body)).agent.pipeline;
      return new Response(JSON.stringify({ agent_session_id: 'mock', status: 'running' }), { status: 201, headers: { 'Content-Type': 'application/json' } });
    } });
    const agent = new Agent({ client, instructions: 'Test only', greeting: 'Hello' }).withStt(new AresSTT()).withLlm(buildLlm(selected, { failureMessage: 'Retry', tools: [] })).withTts(buildManagedTts(provider));
    await agent.createSession({ channel: 'test', agentUid: '1234', remoteUids: ['5678'], token: 'mock' }).start();
    assert.ok(captured);
    assert.equal(captured.asr.vendor, 'ares');
    assert.equal(captured.llm.vendor, 'openai');
    assert.equal(captured.llm.model, 'gpt-4.1-mini', 'Managed GPT-4.1 mini');
    assert.equal(captured.llm.credential?.mode, 'managed', 'Managed LLM sends no provider key');
    assert.equal(captured.llm.credential?.fields, undefined);
    assert.equal(captured.llm.params?.reasoning_effort, undefined);
    assert.equal(captured.llm.params?.service_tier, undefined);
    assert.equal(captured.llm.params?.max_tokens, 400);
    assert.equal(captured.tts.vendor, provider);
    assert.equal(captured.tts.credential?.mode, 'managed', `${provider}: Agora-managed TTS`);
    assert.equal(captured.tts.credential?.fields, undefined);
    if (provider === 'minimax') assert.equal(captured.tts.params?.model, MANAGED_TTS.minimax.model);
    if (provider === 'cartesia') assert.equal(captured.tts.params?.model_id ?? captured.tts.model, MANAGED_TTS.cartesia.model);
    assert.equal(captured.tts.params?.key, undefined);
    assert.equal(captured.tts.params?.api_key, undefined);
    console.log(provider, JSON.stringify(captured.tts));
  }
}
void main().catch((error) => { console.error(error); process.exitCode = 1; });
