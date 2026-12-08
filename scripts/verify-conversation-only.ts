import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Agent } from 'agora-agents';
import { NextRequest } from 'next/server';
import { getScenarioTools } from '../lib/agent-tools';
import { getScenarioConfig, getScenarioPrompt } from '../lib/agent-config';
import { getScenarioPresentation } from '../lib/presentation';
import { DEFAULT_SELECTION, PRACTICE_LANGUAGES, getPracticeLanguage, transcriptionVocabulary, type LessonSelection } from '../lib/lessons';
import { RUNTIME_PROFILE } from '../lib/runtime-profile';

type MllmShape = {
  vendor?: string;
  enable?: boolean;
  params?: Record<string, unknown>;
  greeting_message?: string;
  turn_detection?: { mode?: string; server_vad_config?: Record<string, unknown> };
};

async function main() {
  const config = getScenarioConfig();
  assert.equal(getScenarioPresentation().id, config.id);
  assert.deepEqual(getScenarioTools(), []);
  // The landing page stays free of business sessions (tolerant: the UI is maintained separately).
  const landing = fs.readFileSync('components/LandingPage.tsx', 'utf8');
  assert.doesNotMatch(landing, /api\/scenarios|shopping_session_id|event_session_id|followUpApi|useShopping|useFollowUps/);

  process.env.NEXT_PUBLIC_AGORA_APP_ID = '0123456789abcdef0123456789abcdef';
  process.env.NEXT_AGORA_APP_CERTIFICATE = 'fedcba9876543210fedcba9876543210';
  process.env.NEXT_GEMINI_API_KEY = 'synthetic-gemini-key';
  delete process.env.NEXT_GEMINI_LIVE_MODEL;
  delete process.env.NEXT_GEMINI_TURN_DETECTION;
  delete process.env.NEXT_GEMINI_LANGUAGE_CODES;
  delete process.env.NEXT_GEMINI_CUSTOM_VOCABULARY;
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
      const response = await invite(body);
      const result = await response.json();
      assert.equal(response.status, 200, 'A lesson must start without a business session: ' + JSON.stringify(result));
      assert.equal(result.agent_id, 'conversation-only-agent');
      const actual = captured as unknown as Agent;
      assert.equal(actual.advancedFeatures?.enable_rtm, true);
      assert.equal(actual.advancedFeatures?.enable_tools, false);
      assert.equal(actual.llm, undefined, 'No cascading LLM in MLLM mode');
      assert.equal(actual.tts, undefined, 'No cascading TTS in MLLM mode');
      assert.equal(actual.stt, undefined, 'No cascading STT in MLLM mode');
      assert.equal(actual.instructions, undefined, 'Agent-level instructions are ignored in MLLM mode; they belong on the vendor');
      assert.equal(actual.turnDetection, undefined, 'No top-level cascading turn detection in MLLM mode');
      const mllm = actual.mllm as MllmShape;
      assert.equal(mllm.enable, undefined, 'SDK enables MLLM in the serialized advanced_features block');
      assert.equal(mllm.vendor, 'gemini');
      assert.equal(mllm.params?.instructions, getScenarioPrompt(selection), JSON.stringify(body));
      assert.equal(mllm.greeting_message, getScenarioConfig(selection).greeting);
      assert.deepEqual(mllm.params?.language_codes, ['en', getPracticeLanguage(selection.language).geminiCode], 'language_codes (English plus the practice language) are sent by default');
      assert.equal(mllm.params?.transcribe_user, true);
      assert.equal(mllm.params?.voice, RUNTIME_PROFILE.mllm.voice, 'Shared default voice unless a pack sets one');
      assert.equal(mllm.params?.input_audio_transcription, undefined, 'custom_vocabulary is opt-in (NEXT_GEMINI_CUSTOM_VOCABULARY=on)');
      assert.equal(mllm.params?.transcribe_agent, true);
      assert.equal(mllm.turn_detection, undefined, "Gemini's default server VAD: no turn_detection block unless NEXT_GEMINI_TURN_DETECTION=custom");
      assert.deepEqual(sessionOptions.remoteUids, ['voice-user']);
      assert.equal(sessionOptions.channel, 'voice-only-channel');
      assert.ok(sessionOptions.name && !names.has(sessionOptions.name), 'Each start (including a lesson change on the same channel) needs a unique agent name');
      names.add(sessionOptions.name);
    }

    // Opt-in tuned server VAD; language_codes escape hatch (=off omits them).
    process.env.NEXT_GEMINI_TURN_DETECTION = 'custom';
    process.env.NEXT_GEMINI_LANGUAGE_CODES = 'off';
    try {
      const optIn = await invite({ practice_language: 'el' });
      assert.equal(optIn.status, 200);
      const optMllm = (captured as unknown as Agent).mllm as MllmShape;
      assert.deepEqual(optMllm.turn_detection, {
        mode: 'server_vad',
        server_vad_config: { prefix_padding_ms: 300, silence_duration_ms: 500, start_of_speech_sensitivity: 'START_SENSITIVITY_LOW', end_of_speech_sensitivity: 'END_SENSITIVITY_HIGH' },
      });
      assert.equal(optMllm.params?.language_codes, undefined, 'NEXT_GEMINI_LANGUAGE_CODES=off omits language_codes');
      process.env.NEXT_GEMINI_TURN_DETECTION = 'yes';
      for (const value of ['on', 'true', 'false', '0']) {
        process.env.NEXT_GEMINI_LANGUAGE_CODES = value;
        await invite({ practice_language: 'el' });
        const otherMllm = (captured as unknown as Agent).mllm as MllmShape;
        assert.equal(otherMllm.turn_detection, undefined, 'Only the exact value "custom" opts in');
        assert.deepEqual(otherMllm.params?.language_codes, ['en', 'el'], `Only the exact value "off" omits language_codes (got ${value})`);
      }
      // The env file cannot change the voice (negative pin), plus the experimental transcription vocabulary.
      process.env.NEXT_GEMINI_VOICE = 'Kore';
      process.env.NEXT_GEMINI_CUSTOM_VOCABULARY = 'on';
      await invite({ practice_language: 'el' });
      const auditionMllm = (captured as unknown as Agent).mllm as MllmShape;
      assert.equal(auditionMllm.params?.voice, RUNTIME_PROFILE.mllm.voice, 'Setting NEXT_GEMINI_VOICE in the environment has no effect on the voice');
      assert.deepEqual(auditionMllm.params?.input_audio_transcription, { custom_vocabulary: transcriptionVocabulary({ ...DEFAULT_SELECTION, language: 'el' }) });
      assert.ok(!JSON.stringify(auditionMllm.params?.input_audio_transcription).includes('Άλεξ'), 'The placeholder name is not sent as vocabulary');
      assert.equal(auditionMllm.params?.transcribe_user, true);
    } finally {
      delete process.env.NEXT_GEMINI_TURN_DETECTION;
      delete process.env.NEXT_GEMINI_LANGUAGE_CODES;
      delete process.env.NEXT_GEMINI_VOICE;
      delete process.env.NEXT_GEMINI_CUSTOM_VOCABULARY;
    }

    // learner_name: optional, normalized, invalid → absent (never a 400), never logged.
    const logged: string[] = [];
    const originalConsole = { log: console.log, error: console.error, warn: console.warn, info: console.info };
    for (const level of ['log', 'error', 'warn', 'info'] as const) console[level] = (...args: unknown[]) => { logged.push(args.map(String).join(' ')); };
    try {
      const elSelection = { ...DEFAULT_SELECTION, language: 'el' } as LessonSelection;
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
        const named = (captured as unknown as Agent).mllm as MllmShape;
        assert.equal(named.params?.instructions, getScenarioPrompt(elSelection, 'practice', { learnerName: expected }), `learner_name ${JSON.stringify(value)}`);
        assert.equal(named.greeting_message, getScenarioConfig(elSelection, 'practice', expected).greeting);
        if (expected === null) assert.equal(named.params?.instructions, getScenarioPrompt(elSelection), 'invalid name is treated as absent');
      }
      const scene = await invite({ practice_language: 'el', mode: 'scene', learner_name: 'Priya' });
      assert.equal(scene.status, 200);
      const sceneNamed = (captured as unknown as Agent).mllm as MllmShape;
      assert.equal(sceneNamed.params?.instructions, getScenarioPrompt(elSelection, 'scene', { learnerName: 'Priya' }));
      assert.equal(sceneNamed.greeting_message, getScenarioConfig(elSelection, 'scene').greeting, 'scene greeting stays in character');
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

    // Scene round: same channel, mode 'scene', different instructions and greeting.
    let modeStarts = 6 + nameStarts;
    for (const pack of PRACTICE_LANGUAGES) {
      const selection = { language: pack.id, level: 'beginner', lessonId: 'ordering' } as LessonSelection;
      const body = { practice_language: pack.id, level: 'beginner', lesson_id: 'ordering' };
      const practice = await invite({ ...body, mode: 'practice' });
      assert.equal(practice.status, 200);
      const practiceMllm = (captured as unknown as Agent).mllm as MllmShape;
      assert.equal(practiceMllm.params?.instructions, getScenarioPrompt(selection, 'practice'));
      const practiceName = sessionOptions.name;
      const scene = await invite({ ...body, mode: 'scene' });
      assert.equal(scene.status, 200, 'Scene round starts');
      const sceneMllm = (captured as unknown as Agent).mllm as MllmShape;
      assert.equal(sceneMllm.params?.instructions, getScenarioPrompt(selection, 'scene'), `${pack.id}: scene instructions on the vendor`);
      assert.equal(sceneMllm.greeting_message, getScenarioConfig(selection, 'scene').greeting);
      assert.notEqual(sceneMllm.params?.instructions, practiceMllm.params?.instructions);
      assert.notEqual(sceneMllm.greeting_message, practiceMllm.greeting_message);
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
    assert.match((await missingKey.json()).error, /NEXT_GEMINI_API_KEY/);
    assert.equal(starts, cases.length + modeStarts, 'Rejected requests must not start an agent');
  } finally {
    Agent.prototype.createSession = originalCreate;
  }
  console.log('Conversation-only MLLM startup, lesson validation and disabled tools passed: ' + config.id);
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
