import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Agent } from 'agora-agents';
import { NextRequest } from 'next/server';
import { getScenarioTools } from '../lib/agent-tools';
import { FAILURE_MESSAGE, getScenarioConfig, getScenarioPrompt } from '../lib/agent-config';
import { getScenarioPresentation } from '../lib/presentation';
import { DEFAULT_SELECTION, PRACTICE_LANGUAGES, getPracticeLanguage, recognitionKeywords, type LessonSelection } from '../lib/lessons';
import { LLM_PROVIDERS, RUNTIME_PROFILE } from '../lib/runtime-profile';
import { verifySpeakToken, verifySpeechReadToken } from '../lib/speak-tool';
import { systemPromptText } from '../lib/llm-providers';

type LlmShape = {
  style?: string;
  url?: string;
  api_key?: string;
  vendor?: string;
  headers?: Record<string, string>;
  params?: Record<string, unknown>;
  system_messages?: Record<string, unknown>[];
  greeting_message?: string;
  failure_message?: string;
  tools?: { function: { name: string; parameters: { properties: Record<string, { enum?: string[] }> } }; server: { url: string; method: string; headers: Record<string, string>; body: Record<string, unknown> } }[];
};
type TtsShape = { vendor?: string; params?: Record<string, unknown> };
type SttShape = { vendor?: string; keywords?: string[]; language?: string };

const BASE = 'https://coach.example.ngrok.app';
const SECRET = 'fedcba9876543210fedcba9876543210';

async function main() {
  const config = getScenarioConfig();
  assert.equal(getScenarioPresentation().id, config.id);
  assert.deepEqual(getScenarioTools(), [], 'No business tools are registered');
  // The landing page stays free of business sessions (tolerant: the UI is maintained separately).
  const landing = fs.readFileSync('components/LandingPage.tsx', 'utf8');
  assert.doesNotMatch(landing, /api\/scenarios|shopping_session_id|event_session_id|followUpApi|useShopping|useFollowUps/);

  process.env.NEXT_PUBLIC_AGORA_APP_ID = '0123456789abcdef0123456789abcdef';
  process.env.NEXT_AGORA_APP_CERTIFICATE = SECRET;
  process.env.NEXT_GEMINI_API_KEY = 'synthetic-gemini-key';
  process.env.NEXT_PUBLIC_BASE_URL = BASE;
  for (const name of ['NEXT_LLM_PROVIDER', 'NEXT_LLM_MODEL', 'NEXT_OPENAI_API_KEY', 'NEXT_ANTHROPIC_API_KEY', 'NEXT_XAI_API_KEY', 'NEXT_TOOL_TOKEN_SECRET', 'NEXT_COACH_TOOLS']) delete process.env[name];
  process.env.NEXT_LLM_PROVIDER = 'gemini'; // retain coverage of the optional Gemini LLM
  const { POST } = await import('../app/api/invite-agent/route');
  const originalCreate = Agent.prototype.createSession;
  let captured: Agent | null = null;
  let sessionOptions: { remoteUids?: string[]; name?: string; channel?: string } = {};
  let starts = 0;
  Agent.prototype.createSession = (function (this: Agent, options: typeof sessionOptions) {
    captured = this;
    sessionOptions = options;
    return { start: async () => { starts += 1; return 'conversation-only-agent'; } };
  }) as unknown as typeof Agent.prototype.createSession;
  const invite = (body: Record<string, unknown>) => POST(new NextRequest('http://localhost/api/invite-agent', {
    method: 'POST',
    body: JSON.stringify({ requester_id: 'voice-user', channel_name: 'voice-only-channel', ...body }),
  }));
  const shape = () => {
    const agent = captured as unknown as Agent;
    return { agent, llm: agent.llm as LlmShape, tts: agent.tts as TtsShape, stt: agent.stt as SttShape };
  };
  try {
    const cases: [Record<string, unknown>, LessonSelection][] = [
      [{}, DEFAULT_SELECTION],
      ...PRACTICE_LANGUAGES.map((pack, index): [Record<string, unknown>, LessonSelection] => {
        const lessonId = (['greetings', 'where-you-live', 'ordering', 'asking-for-help'] as const)[index % 4];
        return [{ practice_language: pack.id, level: 'beginner', lesson_id: lessonId }, { language: pack.id, level: 'beginner', lessonId }];
      }),
      [{ practice_language: 'hi' }, { ...DEFAULT_SELECTION, language: 'hi' }],
    ];
    const names = new Set<string>();
    for (const [body, selection] of cases) {
      const pack = getPracticeLanguage(selection.language);
      const response = await invite(body);
      const result = await response.json();
      assert.equal(response.status, 200, 'A lesson must start without a business session: ' + JSON.stringify(result));
      assert.equal(result.agent_id, 'conversation-only-agent');
      assert.ok(verifySpeechReadToken(SECRET, 'voice-only-channel', result.speech_token), 'The browser gets a speech-read token for this channel');
      const { agent, llm, tts, stt } = shape();
      assert.equal(agent.mllm, undefined, 'Cascading pipeline: no MLLM');
      assert.equal(agent.advancedFeatures?.enable_rtm, true);
      assert.equal(agent.advancedFeatures?.enable_tools, true, 'Tools on: the speak tool is how target-language speech is produced');
      // STT: Agora ARES with the lesson keywords (the two-language list is written on the wire; verify:api pins it).
      assert.equal(stt.vendor, 'ares');
      assert.deepEqual(stt.keywords, recognitionKeywords(selection));
      // LLM: default provider gemini, prompt as the system message, greeting on the vendor.
      assert.equal(llm.style, 'gemini');
      assert.equal(llm.params?.model, LLM_PROVIDERS.gemini.model);
      assert.ok(llm.url?.includes(`/models/${LLM_PROVIDERS.gemini.model}:streamGenerateContent`), 'Gemini stream URL');
      // Gemini style: system_messages are Gemini Content objects (a `content` field is a 400 at Google).
      assert.deepEqual(llm.system_messages, [{ role: 'user', parts: [{ text: getScenarioPrompt(selection) }] }], JSON.stringify(body));
      // Gemini params: only the model (no output cap: thinking tokens count against it).
      assert.deepEqual(llm.params, { model: LLM_PROVIDERS.gemini.model });
      assert.equal(llm.greeting_message, getScenarioConfig(selection).greeting);
      assert.equal(llm.failure_message, FAILURE_MESSAGE);
      assert.equal(agent.instructions, undefined, 'The prompt lives on the LLM vendor, not the deprecated agent field');
      // Tools: exactly the speak tool, bound to this channel and this language.
      assert.equal(llm.tools?.length, 1);
      const speak = llm.tools![0];
      assert.equal(speak.function.name, 'speak');
      assert.deepEqual(speak.function.parameters.properties.language.enum, [pack.id]);
      assert.equal(speak.server.method, 'POST');
      assert.equal(speak.server.url, `${BASE}/api/coach-speak?channel=voice-only-channel&lang=${pack.id}`);
      assert.deepEqual(speak.server.body, { text: '{{args.text}}', language: '{{args.language}}', tool_call_id: '{{tool_call_id}}' });
      const token = speak.server.headers.Authorization.replace(/^Bearer /, '');
      assert.ok(verifySpeakToken(SECRET, 'voice-only-channel', pack.id, token), 'Speak token binds channel and language');
      assert.ok(!verifySpeakToken(SECRET, 'voice-only-channel', pack.id === 'el' ? 'es' : 'el', token), 'Speak token rejects another language');
      assert.equal(tts.vendor, 'minimax');
      assert.equal(tts.params?.api_key, undefined);
      assert.deepEqual(tts.params?.voice_setting, { voice_id: RUNTIME_PROFILE.tts.voice });
      // Turn detection: VAD, as documented for multi-language ARES.
      assert.equal(agent.turnDetection?.config?.end_of_speech?.mode, 'vad');
      assert.deepEqual(sessionOptions.remoteUids, ['voice-user']);
      assert.equal(sessionOptions.channel, 'voice-only-channel');
      assert.ok(sessionOptions.name && !names.has(sessionOptions.name), 'Each start (including a lesson change on the same channel) needs a unique agent name');
      names.add(sessionOptions.name);
    }

    // The env file cannot change the voice (negative pin).
    process.env.NEXT_GEMINI_VOICE = 'Kore';
    process.env.NEXT_TTS_VOICE = 'Kore';
    await invite({ practice_language: 'el' });
    assert.equal(JSON.stringify(shape().tts.params?.voice_setting), JSON.stringify({ voice_id: RUNTIME_PROFILE.tts.voice }), 'A voice variable in the environment has no effect');
    assert.ok(!JSON.stringify(shape().stt.keywords).includes('Άλεξ'), 'The placeholder name is not sent as a keyword');
    delete process.env.NEXT_GEMINI_VOICE;
    delete process.env.NEXT_TTS_VOICE;
    let extraStarts = 1;

    // LLM provider registry: each provider's request shape and its missing-key error.
    const elSelection = { ...DEFAULT_SELECTION, language: 'el' } as LessonSelection;
    const providerKeys = { openai: 'NEXT_OPENAI_API_KEY', anthropic: 'NEXT_ANTHROPIC_API_KEY', xai: 'NEXT_XAI_API_KEY' } as const;
    for (const [provider, envKey] of Object.entries(providerKeys) as [keyof typeof providerKeys, string][]) {
      process.env.NEXT_LLM_PROVIDER = provider;
      const missing = await invite({ practice_language: 'el' });
      if (provider === 'openai') {
        assert.equal(missing.status, 200, 'Managed default starts without an OpenAI key');
        assert.equal(shape().llm.api_key, undefined);
        extraStarts += 1;
      } else {
        assert.equal(missing.status, 500);
        assert.match((await missing.json()).error, new RegExp(`Missing required environment variable: ${envKey}`));
      }
      process.env[envKey] = `synthetic-${provider}-key`;
      assert.equal((await invite({ practice_language: 'el' })).status, 200);
      extraStarts += 1;
      const { llm, tts } = shape();
      assert.equal(llm.style, LLM_PROVIDERS[provider].style, provider);
      assert.equal(llm.url, LLM_PROVIDERS[provider].url);
      assert.equal(llm.api_key, provider === 'openai' ? undefined : `synthetic-${provider}-key`);
      assert.equal(llm.params?.model, LLM_PROVIDERS[provider].model);
      assert.deepEqual(llm.system_messages, [{ role: 'system', content: getScenarioPrompt(elSelection) }]);
      assert.equal(llm.tools?.[0].function.name, 'speak', `${provider}: same speak tool`);
      assert.equal(tts.vendor, 'minimax', `${provider}: TTS stays managed MiniMax`);
      if (provider === 'anthropic') {
        assert.equal(llm.headers?.['anthropic-version'], '2023-06-01');
        assert.equal(llm.params?.max_tokens, RUNTIME_PROFILE.llm.maxTokens);
      }
      if (provider === 'xai') assert.equal(llm.vendor, 'xai');
      if (provider === 'openai') {
        assert.equal(llm.params?.reasoning_effort, undefined);
        assert.equal(llm.params?.service_tier, undefined);
      }
      process.env.NEXT_LLM_MODEL = 'evaluation-model';
      await invite({ practice_language: 'el' });
      extraStarts += 1;
      assert.equal(shape().llm.params?.model, 'evaluation-model', 'NEXT_LLM_MODEL overrides the model');
      delete process.env.NEXT_LLM_MODEL;
      delete process.env[envKey];
    }
    process.env.NEXT_LLM_PROVIDER = 'mistral';
    const unknownProvider = await invite({ practice_language: 'el' });
    assert.equal(unknownProvider.status, 500);
    assert.match((await unknownProvider.json()).error, /Unsupported NEXT_LLM_PROVIDER: "mistral"\. Supported: gemini, openai, anthropic, xai/);
    process.env.NEXT_LLM_PROVIDER = 'GEMINI';
    assert.equal((await invite({ practice_language: 'el' })).status, 200, 'Provider id is case-insensitive');
    extraStarts += 1;
    process.env.NEXT_LLM_PROVIDER = 'gemini';

    // Local practice requires only Agora credentials.
    delete process.env.NEXT_PUBLIC_BASE_URL;
    delete process.env.NEXT_LLM_PROVIDER;
    const geminiKey = process.env.NEXT_GEMINI_API_KEY;
    delete process.env.NEXT_GEMINI_API_KEY;
    for (const mode of ['practice', 'scene']) {
      const noBase = await invite({ practice_language: 'el', mode });
      assert.equal(noBase.status, 200);
      extraStarts += 1;
      const result = await noBase.json();
      assert.equal(result.speech_token, undefined);
      assert.equal(result.written_feedback, false);
      assert.equal(shape().agent.advancedFeatures?.enable_tools, false);
      assert.equal(shape().llm.tools?.length ?? 0, 0);
      const prompt = systemPromptText(shape().llm.system_messages) ?? '';
      assert.match(prompt, /native script/);
      assert.doesNotMatch(prompt, /call speak|speak tool|through speak|reply stays empty/);
    }
    if (geminiKey) process.env.NEXT_GEMINI_API_KEY = geminiKey;
    process.env.NEXT_LLM_PROVIDER = 'gemini';
    process.env.NEXT_PUBLIC_BASE_URL = 'ftp://coach.example';
    assert.match((await (await invite({ practice_language: 'el' })).json()).error, /Invalid NEXT_PUBLIC_BASE_URL/);
    process.env.NEXT_PUBLIC_BASE_URL = `${BASE}/`;
    await invite({ practice_language: 'el' });
    extraStarts += 1;
    assert.ok(shape().llm.tools![0].server.url.startsWith(`${BASE}/api/coach-speak?`), 'Trailing slash is trimmed');
    process.env.NEXT_PUBLIC_BASE_URL = BASE;

    // learner_name: optional, normalized, invalid → absent (never a 400), never logged.
    const logged: string[] = [];
    const originalConsole = { log: console.log, error: console.error, warn: console.warn, info: console.info };
    for (const level of ['log', 'error', 'warn', 'info'] as const) console[level] = (...args: unknown[]) => { logged.push(args.map(String).join(' ')); };
    try {
      const nameCases: [unknown, string | null][] = [
        ['Priya', 'Priya'],
        ['  Ana \n\t María  ', 'Ana María'],
        ['Δημήτρης', 'Δημήτρης'],
        ['प्रिया', 'प्रिया'],
        ['민지', '민지'],
        ['さくら', 'さくら'],
        ['x'.repeat(60), 'x'.repeat(40)],
        ['', null],
        ['   ', null],
        ['\u0000\u0007', null],
        ['123', null],
        [42, null],
        [null, null],
        [['Priya'], null],
        [{ name: 'Priya' }, null],
      ];
      for (const [value, expected] of nameCases) {
        const response = await invite({ practice_language: 'el', learner_name: value });
        assert.equal(response.status, 200, `learner_name ${JSON.stringify(value)} never fails the request`);
        const { llm } = shape();
        assert.equal(systemPromptText(llm.system_messages), getScenarioPrompt(elSelection, 'practice', { learnerName: expected }), `learner_name ${JSON.stringify(value)}`);
        assert.equal(llm.greeting_message, getScenarioConfig(elSelection, 'practice', expected).greeting);
        if (expected === null) assert.equal(systemPromptText(llm.system_messages), getScenarioPrompt(elSelection), 'invalid name is treated as absent');
      }
      const scene = await invite({ practice_language: 'el', mode: 'scene', learner_name: 'Priya' });
      assert.equal(scene.status, 200);
      assert.equal(systemPromptText(shape().llm.system_messages), getScenarioPrompt(elSelection, 'scene', { learnerName: 'Priya' }));
      assert.equal(shape().llm.greeting_message, getScenarioConfig(elSelection, 'scene').greeting, 'scene greeting does not use the name');
      // A failing start (missing key) must not log the name either.
      const savedKey = process.env.NEXT_GEMINI_API_KEY;
      delete process.env.NEXT_GEMINI_API_KEY;
      assert.equal((await invite({ practice_language: 'el', learner_name: 'Priya' })).status, 500);
      process.env.NEXT_GEMINI_API_KEY = savedKey;
    } finally {
      Object.assign(console, originalConsole);
    }
    assert.ok(!logged.some((line) => /Priya|María|Δημήτρης|प्रिया|민지|さくら/.test(line)), 'learner_name is never logged');
    const nameStarts = 16;

    // Scene round: same channel, mode 'scene', different prompt and greeting; the speak tool stays.
    let modeStarts = extraStarts + nameStarts;
    for (const pack of PRACTICE_LANGUAGES) {
      const selection = { language: pack.id, level: 'beginner', lessonId: 'ordering' } as LessonSelection;
      const body = { practice_language: pack.id, level: 'beginner', lesson_id: 'ordering' };
      const practice = await invite({ ...body, mode: 'practice' });
      assert.equal(practice.status, 200);
      const practiceLlm = shape().llm;
      assert.equal(systemPromptText(practiceLlm.system_messages), getScenarioPrompt(selection, 'practice'));
      const practiceName = sessionOptions.name;
      const scene = await invite({ ...body, mode: 'scene' });
      assert.equal(scene.status, 200, 'Scene round starts');
      const sceneLlm = shape().llm;
      assert.equal(systemPromptText(sceneLlm.system_messages), getScenarioPrompt(selection, 'scene'), `${pack.id}: scene prompt on the vendor`);
      assert.equal(sceneLlm.greeting_message, getScenarioConfig(selection, 'scene').greeting);
      assert.equal(sceneLlm.tools?.map((tool) => tool.function.name).join(), 'speak', 'Scene keeps only the speak tool');
      assert.notEqual(systemPromptText(sceneLlm.system_messages), systemPromptText(practiceLlm.system_messages));
      assert.notEqual(sceneLlm.greeting_message, practiceLlm.greeting_message);
      assert.equal(sessionOptions.channel, 'voice-only-channel', 'Scene restarts on the same channel');
      assert.notEqual(sessionOptions.name, practiceName, 'Scene restart gets a unique agent name');
      modeStarts += 2;
    }

    const rejected: [Record<string, unknown>, RegExp][] = [
      [{ practice_language: 'zz' }, /Unsupported practice_language: "zz"/],
      [{ practice_language: null }, /Unsupported practice_language: null/],
      [{ practice_language: 'el', level: 'expert' }, /Unsupported level: "expert"/],
      [{ practice_language: 'el', lesson_id: 'weather' }, /Unsupported lesson_id: "weather"/],
      [{ practice_language: 'el', mode: 'quiz' }, /Unsupported mode: "quiz"\. Supported: practice, scene/],
      [{ practice_language: 'el', mode: null }, /Unsupported mode: null/],
      [{ practice_language: 'el', mode: 'SCENE' }, /Unsupported mode: "SCENE"/],
    ];
    for (const [body, message] of rejected) {
      const response = await invite(body);
      assert.equal(response.status, 400, JSON.stringify(body));
      assert.match((await response.json()).error, message);
    }
    const missingIds = await POST(new NextRequest('http://localhost/api/invite-agent', { method: 'POST', body: JSON.stringify({ practice_language: 'el' }) }));
    assert.equal(missingIds.status, 400);

    delete process.env.NEXT_GEMINI_API_KEY;
    const missingKey = await invite({ practice_language: 'el' });
    assert.equal(missingKey.status, 500);
    assert.match((await missingKey.json()).error, /Missing required environment variable: NEXT_GEMINI_API_KEY/);
    assert.equal(starts, cases.length + modeStarts, 'Rejected requests must not start an agent');
  } finally {
    Agent.prototype.createSession = originalCreate;
  }
  console.log('Cascading startup, LLM provider registry, speak tool wiring and lesson validation passed: ' + config.id);
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
