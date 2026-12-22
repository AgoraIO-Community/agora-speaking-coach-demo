import { strict as assertStrict } from 'node:assert';
import { operationShortCode } from '../lib/cli-channel-code.mjs';
import fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { AgoraClient, Agent } from 'agora-agents';
import { RtcTokenBuilder } from 'agora-token';
import { NextRequest } from 'next/server';
import { getLesson, getPracticeLanguage, recognitionKeywords, type LessonSelection } from '../lib/lessons';
import { clearSpeakSessions, registerSpeakAgent, signSpeakToken, signSpeechReadToken } from '../lib/speak-tool';
import { getScenarioConfig, getScenarioPrompt } from '../lib/agent-config';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function getJson(response: Response) {
  return response.json() as Promise<Record<string, unknown>>;
}

process.env.NEXT_PUBLIC_AGORA_APP_ID = '0123456789abcdef0123456789abcdef';
process.env.NEXT_AGORA_APP_CERTIFICATE = 'fedcba9876543210fedcba9876543210';
process.env.NEXT_GEMINI_API_KEY = 'synthetic-gemini-key';
process.env.NEXT_PUBLIC_BASE_URL = 'https://coach.example.ngrok.app';
for (const name of ['NEXT_LLM_PROVIDER', 'NEXT_LLM_MODEL', 'NEXT_TOOL_TOKEN_SECRET', 'NEXT_COACH_TOOLS']) delete process.env[name];

process.env.NEXT_LLM_PROVIDER = 'gemini'; // optional provider regression coverage

async function verifyDefaultChannels(getToken: (request: NextRequest) => Promise<Response>) {
  const cwd = process.cwd();
  const env = process.env;
  const dir = await fs.mkdtemp(path.join(tmpdir(), 'demo-channel-'));
  process.env = { ...env, AGORA_HOME: dir, CI: '', VERCEL: '', NEXT_PUBLIC_DEMO_ANALYTICS_ORIGIN: '',
    AGORA_API_BASE_URL: '', AGORA_TELEMETRY_CN_MODE: '', AGORA_TELEMETRY_CN_URL: '',
    AGORA_TELEMETRY_URL: 'http://127.0.0.1:1/api/telemetry/v1/events', DO_NOT_TRACK: '', AGORA_TELEMETRY_ENABLED: '1', AGORA_SENTRY_ENABLED: '1' };
  process.chdir(dir);
  const channel = async () => {
    const response = await getToken(new NextRequest('http://localhost/api/generate-agora-token?uid=42'));
    assertStrict.equal(response.status, 200);
    const body = await response.json();
    assertStrict.equal(body.token, 'mock-rtc-rtm-token');
    assertStrict.ok(Buffer.byteLength(body.channel) <= 64);
    return String(body.channel);
  };
  const prefix = 'top10-multilingual-speaking-coach-1700000000-';
  const legacy = new RegExp('^' + prefix + '[a-z0-9]{6}$');
  const correlated = new RegExp('^' + prefix + 'o6nh7ZcyyrI-[a-z0-9]{6}$');
  const id = '550e8400-e29b-41d4-a716-446655440000';
  const marker = '.agora-demo-operation-id';
  const binding = '.agora/project.json';
  try {
    await fs.writeFile('.agora-demo-install-time', '1700000000\n');
    assertStrict.match(await channel(), legacy);
    await fs.writeFile(marker, id);
    assertStrict.match(await channel(), legacy);
    await fs.mkdir('.agora');
    await fs.writeFile(binding, JSON.stringify({ operationId: id }));
    const first = await channel();
    assertStrict.match(first, correlated);
    assertStrict.notEqual(await channel(), first);
    await fs.writeFile(marker, 'invalid');
    assertStrict.match(await channel(), correlated);
    for (const [key, value] of Object.entries({ DO_NOT_TRACK: '1', AGORA_TELEMETRY_ENABLED: '0',
      AGORA_SENTRY_ENABLED: '0', CI: 'true', VERCEL: '1', NEXT_PUBLIC_DEMO_ANALYTICS_ORIGIN: 'https://demo.test' })) {
      const previous = process.env[key];
      process.env[key] = value;
      assertStrict.match(await channel(), legacy);
      process.env[key] = previous;
    }
    await fs.writeFile('config.json', '{"telemetryEnabled":false}');
    assertStrict.match(await channel(), legacy);
    await fs.unlink('config.json');
    assertStrict.match(await channel(), correlated);
    await fs.writeFile(marker, id);
    for (const raw of ['{}', '{', 'null', JSON.stringify({ operationId: id.toUpperCase() }),
      JSON.stringify({ operationId: id.replace('-4', '-3') }), JSON.stringify({ operationId: id + '\n' }),
      JSON.stringify({ operationId: id, pad: 'x'.repeat(17000) })]) {
      await fs.writeFile(binding, raw);
      assertStrict.match(await channel(), legacy);
    }
    await fs.writeFile(binding, JSON.stringify({ operationId: id, region: 'cn' }));
    assertStrict.match(await channel(), correlated);
    await fs.unlink(binding);
    await fs.mkdir(binding);
    assertStrict.match(await channel(), legacy);
    await fs.rmdir(binding);
    await fs.writeFile(marker, 'x'.repeat(17000));
    assertStrict.match(await channel(), legacy);
    await fs.writeFile(marker, id);
    await fs.writeFile(binding, JSON.stringify({ operationId: id }));
    for (const invalidTime of ['invalid', '9999999999']) {
      await fs.writeFile('.agora-demo-install-time', invalidTime);
      assertStrict.match(await channel(), /-unknown-o6nh7ZcyyrI-/);
    }
    await fs.rm('.agora-demo-install-time');
    assertStrict.match(await channel(), /^top10-multilingual-speaking-coach-unknown-o6nh7ZcyyrI-[a-z0-9]{6}$/);
    console.log('RTC channel bytes: ' + Buffer.byteLength(first) + '/64; vector 550e8400-e29b-41d4-a716-446655440000 -> o6nh7ZcyyrI.');
  } finally {
    process.chdir(cwd);
    process.env = env;
    await fs.rm(dir, { recursive: true, force: true });
  }
}

async function verifyGenerateAgoraTokenRoute() {
  const { GET: generateAgoraToken } =
    await import('../app/api/generate-agora-token/route');
  const originalBuildTokenWithRtm = RtcTokenBuilder.buildTokenWithRtm;
  let tokenBuilderArgs: unknown[] | null = null;

  RtcTokenBuilder.buildTokenWithRtm = ((...args: unknown[]) => {
    tokenBuilderArgs = args;
    return 'mock-rtc-rtm-token';
  }) as typeof RtcTokenBuilder.buildTokenWithRtm;

  try {
    await verifyDefaultChannels(generateAgoraToken);
    const request = new NextRequest(
      'http://localhost:3000/api/generate-agora-token?uid=4321&channel=test-channel',
    );
    const response = await generateAgoraToken(request);
    const body = await getJson(response);

    assert(
      response.status === 200,
      'GET /api/generate-agora-token should return 200',
    );
    assert(
      body.token === 'mock-rtc-rtm-token',
      'GET /api/generate-agora-token should return the built token',
    );
    assert(
      body.uid === '4321',
      'GET /api/generate-agora-token should preserve the requested uid',
    );
    assert(
      body.channel === 'test-channel',
      'GET /api/generate-agora-token should preserve the requested channel',
    );

    assert(
      Array.isArray(tokenBuilderArgs),
      'GET /api/generate-agora-token should call buildTokenWithRtm',
    );
    assert(
      tokenBuilderArgs?.[2] === 'test-channel',
      'buildTokenWithRtm should use the requested channel',
    );
    assert(
      tokenBuilderArgs?.[3] === '4321',
      'buildTokenWithRtm should receive the requested uid as account string',
    );
  } finally {
    RtcTokenBuilder.buildTokenWithRtm = originalBuildTokenWithRtm;
  }
}

async function verifyGenerateAgoraTokenReplacesZeroUid() {
  const { GET: generateAgoraToken } =
    await import('../app/api/generate-agora-token/route');
  const originalBuildTokenWithRtm = RtcTokenBuilder.buildTokenWithRtm;
  let tokenBuilderArgs: unknown[] | null = null;

  RtcTokenBuilder.buildTokenWithRtm = ((...args: unknown[]) => {
    tokenBuilderArgs = args;
    return 'mock-rtc-rtm-token';
  }) as typeof RtcTokenBuilder.buildTokenWithRtm;

  try {
    const request = new NextRequest(
      'http://localhost:3000/api/generate-agora-token?uid=0&channel=test-channel',
    );
    const response = await generateAgoraToken(request);
    const body = await getJson(response);

    assert(
      response.status === 200,
      'GET /api/generate-agora-token?uid=0 should return 200',
    );
    assert(
      typeof body.uid === 'string' && body.uid !== '0',
      'GET /api/generate-agora-token?uid=0 should generate an RTM-safe uid',
    );
    assert(
      Array.isArray(tokenBuilderArgs) && tokenBuilderArgs[3] === body.uid,
      'buildTokenWithRtm should mint the token for the generated uid',
    );
  } finally {
    RtcTokenBuilder.buildTokenWithRtm = originalBuildTokenWithRtm;
  }
}

async function verifyInviteAgentValidation() {
  const { POST: inviteAgent } = await import('../app/api/invite-agent/route');
  const request = new NextRequest('http://localhost:3000/api/invite-agent', {
    body: JSON.stringify({ channel_name: 'missing-requester' }),
    method: 'POST',
  });
  const response = await inviteAgent(request);
  const body = await getJson(response);

  assert(
    response.status === 400,
    'POST /api/invite-agent should reject missing fields',
  );
  assert(
    body.error === 'channel_name and requester_id are required',
    'POST /api/invite-agent should explain validation failure',
  );
}

async function verifyInviteAgentSuccess() {
  const { POST: inviteAgent } = await import('../app/api/invite-agent/route');
  const originalCreateSession = Agent.prototype.createSession;
  let capturedSessionConfig: {
    channel?: string;
    agentUid?: string;
    remoteUids?: string[];
  } | null = null;

  Agent.prototype.createSession = ((sessionConfig: unknown) => {
    capturedSessionConfig = sessionConfig as {
      channel?: string;
      agentUid?: string;
      remoteUids?: string[];
    };
    return {
      start: async () => 'mock-agent-id',
    };
  }) as unknown as typeof Agent.prototype.createSession;

  try {
    const request = new NextRequest('http://localhost:3000/api/invite-agent', {
      body: JSON.stringify({
        requester_id: 'user-4321',
        channel_name: 'test-channel',
        practice_language: 'el',
        level: 'beginner',
        lesson_id: 'greetings',
      }),
      method: 'POST',
    });
    const response = await inviteAgent(request);
    const body = await getJson(response);

    assert(
      response.status === 200,
      'POST /api/invite-agent should return 200 on success',
    );
    assert(
      body.agent_id === 'mock-agent-id',
      'POST /api/invite-agent should return the started agent id',
    );
    assert(
      body.state === 'RUNNING',
      'POST /api/invite-agent should return RUNNING state',
    );
    assert(
      capturedSessionConfig !== null,
      'POST /api/invite-agent should call createSession',
    );
    const sessionConfig = capturedSessionConfig as {
      channel?: string;
      agentUid?: string;
      remoteUids?: string[];
    };

    assert(
      sessionConfig.channel === 'test-channel',
      'POST /api/invite-agent should pass the requested channel to createSession',
    );
    assert(
      typeof body.agent_uid === 'string' && body.agent_uid === sessionConfig.agentUid,
      'The browser must receive the agent UID used for the session',
    );
    assert(
      JSON.stringify(sessionConfig.remoteUids) ===
        JSON.stringify(['user-4321']),
      'POST /api/invite-agent should scope the session to the requesting user',
    );
  } finally {
    Agent.prototype.createSession = originalCreateSession;
  }
}

async function verifyStopConversationValidation() {
  const { POST: stopConversation } =
    await import('../app/api/stop-conversation/route');
  const request = new NextRequest(
    'http://localhost:3000/api/stop-conversation',
    {
      body: JSON.stringify({}),
      method: 'POST',
    },
  );
  const response = await stopConversation(request);
  const body = await getJson(response);

  assert(
    response.status === 400,
    'POST /api/stop-conversation should reject missing agent_id',
  );
  assert(
    body.error === 'agent_id is required',
    'POST /api/stop-conversation should explain validation failure',
  );
}

async function verifyStopConversationSuccess() {
  const { POST: stopConversation } =
    await import('../app/api/stop-conversation/route');
  const originalStopAgent = AgoraClient.prototype.stopAgent;
  let stoppedAgentId: string | null = null;

  AgoraClient.prototype.stopAgent = async function (
    this: AgoraClient,
    agentId: string,
  ) {
    stoppedAgentId = agentId;
  } as typeof AgoraClient.prototype.stopAgent;

  try {
    const request = new NextRequest(
      'http://localhost:3000/api/stop-conversation',
      {
        body: JSON.stringify({ agent_id: 'mock-agent-id' }),
        method: 'POST',
      },
    );
    const response = await stopConversation(request);
    const body = await getJson(response);

    assert(
      response.status === 200,
      'POST /api/stop-conversation should return 200 on success',
    );
    assert(
      body.success === true,
      'POST /api/stop-conversation should return success',
    );
    assert(
      stoppedAgentId === 'mock-agent-id',
      'POST /api/stop-conversation should call stopAgent with the requested agent id',
    );
  } finally {
    AgoraClient.prototype.stopAgent = originalStopAgent;
  }
}

async function verifyRealTokenLifetimes() {
  const require = createRequire(import.meta.url);
  const { AccessToken2 } = require('agora-token/src/AccessToken2') as {
    AccessToken2: new () => {
      from_string(value: string): boolean;
      verifySignature(certificate: string): boolean;
      issueTs: number;
      expire: number;
      services: Array<{ __uid?: Buffer; __user_id?: Buffer }>;
    };
  };
  const lifetimes: Record<string, number> = {};
  const inspect = (label: string, value: unknown) => {
    assert(typeof value === 'string' && value.length > 0, label + ': missing token');
    const parsed = new AccessToken2();
    assert(parsed.from_string(value), label + ': invalid token encoding');
    assert(parsed.verifySignature(process.env.NEXT_AGORA_APP_CERTIFICATE!), label + ': invalid signature');
    assert(Math.abs(parsed.issueTs - Math.floor(Date.now() / 1000)) <= 5, label + ': stale issue time');
    lifetimes[label] = parsed.expire;
    return parsed;
  };
  const { GET } = await import('../app/api/generate-agora-token/route');
  const clientResponse = await GET(new NextRequest('http://localhost/api/generate-agora-token?uid=4321&channel=expiry-regression'));
  inspect('browser', (await getJson(clientResponse)).token);
  const agentUids = new Map<string, string>();
  const originalFetch = globalThis.fetch;
  const joins: StartBody[] = [];
  globalThis.fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    const path = decodeURIComponent(url.pathname);
    assert(url.origin === 'https://agents.api.agora.io', 'SDK requests must target the v3 Platform API, got ' + url.origin);
    const authorization = new Headers(init?.headers).get('Authorization');
    assert(typeof authorization === 'string' && authorization.startsWith('agora token='), 'SDK request must use server-only Agora token auth');
    const start = path.endsWith('/sessions/ephemeral');
    inspect(start ? 'start-rest' : 'stop-rest', authorization.slice('agora token='.length).replace(/^"(.*)"$/, '$1'));
    if (start) {
      const body = JSON.parse(String(init?.body)) as StartBody;
      const { channel, uid, token } = body.transport;
      const parsed = inspect('agent-rtc-rtm', token);
      assertStrict.match(uid, /^[1-9][0-9]*$/);
      assert(Number(uid) >= 10_000_000 && Number(uid) < 2 ** 31, 'Agent UID must be outside the browser range');
      assertStrict.equal(parsed.services.find(s => s.__uid)?.__uid?.toString(), uid);
      assertStrict.equal(parsed.services.find(s => s.__user_id)?.__user_id?.toString(), uid);
      agentUids.set(channel, uid);
      joins.push(body);
      return Response.json({ agent_session_id: 'expiry-regression-agent', status: 'running' }, { status: 201 });
    }
    assert(path.endsWith('/sessions/expiry-regression-agent:stop'), 'Unexpected SDK network request in offline expiry regression: ' + path);
    return new Response(null, { status: 200 });
  };
  try {
    const { POST: invite } = await import('../app/api/invite-agent/route');
    const start = async (channel: string) => {
      const response = await invite(new NextRequest('http://localhost/api/invite-agent', {
        method: 'POST',
        body: JSON.stringify({ requester_id: '4321', channel_name: channel }),
      }));
      assertStrict.equal(response.status, 200);
      const { agent_uid } = await getJson(response);
      assertStrict.equal(agent_uid, agentUids.get(channel), 'The browser must receive the signed UID');
      return agent_uid;
    };
    const [first, second] = await Promise.all([start('expiry-regression'), start('other-channel')]);
    assertStrict.notEqual(first, second, 'Concurrent sessions under the same App ID need distinct RTM identities');
    // Verify the four lesson starts separately from the concurrent identity check.
    joins.length = 0;
    const response = await invite(new NextRequest('http://localhost/api/invite-agent', {
      method: 'POST', body: JSON.stringify({ requester_id: '4321', channel_name: 'expiry-regression', practice_language: 'es', level: 'beginner', lesson_id: 'greetings' }),
    }));
    assert(response.status === 200, 'Real SDK start serialization should succeed with an intercepted transport');
    // Choosing another lesson on screen restarts the agent on the same channel.
    for (const [practice_language, lesson_id, channel_name] of [
      ['es', 'ordering', 'expiry-regression'],
      ['el', 'where-you-live', 'greek-channel'],
      ['hi', 'asking-for-help', 'hindi-channel'],
    ]) {
      const next = await invite(new NextRequest('http://localhost/api/invite-agent', {
        method: 'POST', body: JSON.stringify({ requester_id: '4321', channel_name, practice_language, level: 'beginner', lesson_id }),
      }));
      assert(next.status === 200, `Real SDK serialization should succeed for ${practice_language}/${lesson_id}`);
    }
    // A learner name reaches the prompt between non-angle markers; the angle-bracket guard covers that prompt too.
    const named = await invite(new NextRequest('http://localhost/api/invite-agent', {
      method: 'POST', body: JSON.stringify({ requester_id: '4321', channel_name: 'named-channel', practice_language: 'es', level: 'beginner', lesson_id: 'greetings', learner_name: 'Priya' }),
    }));
    assert(named.status === 200, 'Real SDK serialization should succeed with a learner name');
    const namedPrompt = joins.pop()?.agent.instructions ?? '';
    assert(namedPrompt.includes('[[[learner_display_name\n"Priya"\nlearner_display_name]]]'), 'The learner name is delimited by non-angle markers');
    assert(!/<[^<>]*>/.test(namedPrompt), 'The prompt with a learner name contains no angle-bracket tags');
    const { POST: stop } = await import('../app/api/stop-conversation/route');
    const stopped = await stop(new Request('http://localhost/api/stop-conversation', {
      method: 'POST', body: JSON.stringify({ agent_id: 'expiry-regression-agent' }),
    }));
    assert(stopped.status === 200, 'Real SDK stop serialization should succeed with an intercepted transport');
  } finally {
    globalThis.fetch = originalFetch;
  }
  verifyCascadeWireFormat(joins);
  console.log('Decoded real token lifetimes (seconds):', lifetimes);
  for (const label of ['browser', 'start-rest', 'agent-rtc-rtm', 'stop-rest']) {
    assert(lifetimes[label] === 600, label + ': token lifetime must be ten minutes, got ' + lifetimes[label]);
  }
}

type StartBody = {
  name?: string;
  agent: {
    instructions?: string;
    greeting?: { mode?: string; text?: string };
    pipeline: Record<string, unknown> & { mode?: string };
  };
  transport: { type: string; channel: string; uid: string; subscribe_uids: string[]; token: string; audio_scenario?: string };
  lifecycle?: { idle_timeout_ms?: number; max_duration_ms?: number };
};

function verifyCascadeWireFormat(joins: StartBody[]) {
  assert(joins.length === 4, 'Expected four intercepted session starts, got ' + joins.length);
  const expected: [LessonSelection, string][] = [
    [{ language: 'es', level: 'beginner', lessonId: 'greetings' }, 'expiry-regression'],
    [{ language: 'es', level: 'beginner', lessonId: 'ordering' }, 'expiry-regression'],
    [{ language: 'el', level: 'beginner', lessonId: 'where-you-live' }, 'greek-channel'],
    [{ language: 'hi', level: 'beginner', lessonId: 'asking-for-help' }, 'hindi-channel'],
  ];
  joins.forEach(({ agent, transport, lifecycle }, index) => {
    const [selection, channel] = expected[index];
    const pack = getPracticeLanguage(selection.language);
    const lesson = getLesson(selection);
    const pipeline = agent.pipeline;
    assert(transport.type === 'rtc' && transport.channel === channel, 'Channel must be preserved');
    assert(pipeline.mode === 'cascaded' && !('mllm' in pipeline), 'Cascading request must not send mllm');
    // ASR: Agora ARES limited to English plus the practice language, lesson keywords.
    const asr = pipeline.asr as { vendor?: string; language?: string; params?: { keywords?: string[] } };
    assert(asr?.vendor === 'ares', 'asr.vendor must be ares');
    assert(asr.language === `en-US,${pack.recognitionLocale}`, `asr.language must be English plus ${pack.id} only, got ${asr.language}`);
    assert(JSON.stringify(asr.params?.keywords) === JSON.stringify(recognitionKeywords(selection)), 'asr keywords are the lesson expressions');
    // LLM: Gemini (optional provider) with BYOK credentials; prompt and greeting on the agent; speak tool in llm.tools.
    const llm = pipeline.llm as { vendor?: string; style?: string; url?: string; model?: string; params?: Record<string, unknown>; credential?: { mode?: string; fields?: Record<string, string> }; tools?: { type: string; name: string; server: { url: string; method: string; headers: Record<string, string>; body: Record<string, unknown> } }[] };
    assert(llm?.style === 'gemini' && llm.model === 'gemini-3.6-flash', 'Optional coach model is Gemini gemini-3.6-flash');
    assert(llm.url === 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:streamGenerateContent?alt=sse', 'Gemini stream URL without the key');
    assert(llm.credential?.mode === 'byok' && llm.credential.fields?.api_key === 'synthetic-gemini-key', 'Gemini key is a BYOK credential');
    assert(llm.params === undefined, 'Gemini sends no params (no max_output_tokens: thinking counts against it)');
    const prompt = agent.instructions ?? '';
    assert(prompt === getScenarioPrompt(selection), 'agent.instructions carries the selected lesson prompt');
    assert(!/<[^<>]*>/.test(prompt), 'The prompt contains no angle-bracket tags');
    assert(prompt.includes(lesson.title) && lesson.vocabulary.every(({ text }) => prompt.includes(text)), 'Prompt carries the selected lesson');
    assert(agent.greeting?.text === getScenarioConfig(selection).greeting, 'Greeting is set on the agent');
    assert(llm.tools?.length === 1 && llm.tools[0].type === 'function' && llm.tools[0].name === 'speak', 'llm.tools is exactly the speak tool');
    assert(llm.tools[0].server.url === `https://coach.example.ngrok.app/api/coach-speak?channel=${channel}&lang=${pack.id}`, 'Speak tool URL targets this app with channel and language');
    assert(llm.tools[0].server.method === 'POST' && llm.tools[0].server.headers.Authorization.startsWith('Bearer '), 'Speak tool posts with a bearer token');
    // TTS: managed MiniMax 2.8 Turbo.
    const tts = pipeline.tts as { vendor?: string; credential?: { mode?: string }; params?: Record<string, unknown> };
    assert(tts?.vendor === 'minimax' && tts.params?.model === 'speech-2.8-turbo' && !!tts.params?.voice_setting, 'tts is managed MiniMax 2.8 Turbo');
    assert(tts.credential?.mode === 'managed' && tts.params?.api_key === undefined && tts.params?.key === undefined, 'Managed TTS sends no provider key');
    const turn = pipeline.turn_detection as { end_of_speech?: { type?: string } };
    assert(turn?.end_of_speech?.type === 'vad', 'VAD end of speech');
    assert(transport.audio_scenario === 'chorus', 'chorus audio scenario on the RTC transport');
    assert(JSON.stringify(transport.subscribe_uids) === '["4321"]', 'subscribe_uids must be the requester');
    assert(lifecycle?.idle_timeout_ms === 30_000 && lifecycle.max_duration_ms === 600_000, 'idle timeout and max duration preserved');
  });
  const redacted = JSON.parse(JSON.stringify(joins[2].agent.pipeline)) as Record<string, Record<string, unknown> & { credential?: { fields?: Record<string, string> }; tools?: { server: { headers: Record<string, string> } }[] }>;
  if (redacted.llm.credential?.fields) redacted.llm.credential.fields.api_key = '<redacted>';
  redacted.llm.tools![0].server.headers.Authorization = 'Bearer <redacted>';

  console.log('Serialized asr/llm/tts (el / where-you-live):', JSON.stringify({ asr: redacted.asr, llm: redacted.llm, tts: redacted.tts }, null, 2));
}

async function verifyCoachSpeakRoute() {
  const { POST, GET } = await import('../app/api/coach-speak/route');
  const secret = process.env.NEXT_AGORA_APP_CERTIFICATE!;
  const expiry = Date.now() + 60_000;
  clearSpeakSessions();
  registerSpeakAgent('speak-channel', 'speak-agent', expiry);
  const originalFetch = globalThis.fetch;
  const speaks: { path: string; body: Record<string, unknown> }[] = [];
  const lists: string[] = [];
  let failSpeak = false;
  globalThis.fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    assert(new Headers(init?.headers).get('Authorization')?.startsWith('agora token='), 'Speak route uses server-only Agora token auth');
    const path = decodeURIComponent(url.pathname);
    if (path.endsWith(':speak')) {
      speaks.push({ path, body: JSON.parse(String(init?.body)) });
      if (failSpeak) return Response.json({ detail: 'session not found', reason: 'TaskNotFound' }, { status: 404 });
      return Response.json({ agent_session_id: 'speak-agent', action: 'speak', status: 'accepted' }, { status: 202 });
    }
    if (path.endsWith('/sessions') && (init?.method ?? 'GET') === 'GET') {
      lists.push(url.search);
      return Response.json({ data: { count: 2, list: [{ agent_session_id: 'listed-agent', status: 'running', create_ts: 5, start_ts: 5 }, { agent_session_id: 'older-agent', status: 'running', create_ts: 1, start_ts: 1 }] }, has_more: false, next_cursor: null });
    }
    throw new Error('Unexpected request from the speak route: ' + url.pathname);
  };
  const call = (channel: string, lang: string, token: string | null, body: unknown) => POST(new NextRequest(
    `http://localhost/api/coach-speak?channel=${encodeURIComponent(channel)}&lang=${lang}`,
    { method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: typeof body === 'string' ? body : JSON.stringify(body) },
  ));
  try {
    const elToken = signSpeakToken(secret, 'speak-channel', 'el', expiry);
    // Authentication: token bound to channel and language, purpose-specific, unexpired.
    assert((await call('speak-channel', 'el', null, { text: 'Καλημέρα', language: 'el' })).status === 401, 'No token: 401');
    assert((await call('speak-channel', 'es', elToken, { text: 'Hola', language: 'es' })).status === 401, 'A Greek token cannot voice Spanish');
    assert((await call('other-channel', 'el', elToken, { text: 'Καλημέρα', language: 'el' })).status === 401, 'Token is bound to the channel');
    assert((await call('speak-channel', 'el', signSpeechReadToken(secret, 'speak-channel', expiry), { text: 'Καλημέρα', language: 'el' })).status === 401, 'A browser read token cannot speak');
    assert((await call('speak-channel', 'el', signSpeakToken(secret, 'speak-channel', 'el', Date.now() - 1), { text: 'Καλημέρα', language: 'el' })).status === 401, 'Expired token: 401');
    assert(speaks.length === 0, 'Rejected calls never reach Agora');

    // Accepted: v3 session speak action, queued after the current turn, the cleaned text.
    const ok = await call('speak-channel', 'el', elToken, { text: '  Καλημέρα!\nΤι κάνετε;  ', language: 'el', tool_call_id: 'call-1' });
    const okBody = await getJson(ok);
    assert(ok.status === 200 && okBody.ok === true && okBody.status === 'queued', 'Valid speak is queued: ' + JSON.stringify(okBody));
    assert(/end your turn/.test(String(okBody.instruction)), 'The result tells the model to end its turn');
    assert((speaks.length as number) === 1 && speaks[0].path.endsWith('/sessions/speak-agent:speak'), 'Speak goes to the registered session');
    assert(JSON.stringify(speaks[0].body) === JSON.stringify({ text: 'Καλημέρα! Τι κάνετε;', if_busy: 'queue', interruption: 'inherit' }), 'Speak body: ' + JSON.stringify(speaks[0].body));
    // A Latin learner name inside Greek text is fine.
    assert((await getJson(await call('speak-channel', 'el', elToken, { text: 'Με λένε Priya', language: 'el' }))).ok === true, 'Latin name inside Greek text is accepted');

    // Content checks return ok:false to the model and never reach Agora.
    const before = speaks.length;
    for (const [body, pattern] of [
      [{ text: 'Kaliméra', language: 'el' }, /Greek script, not romanized/],
      [{ text: 'Hola', language: 'es' }, /language must be "el"/],
      [{ text: 'Γεια '.repeat(40), language: 'el' }, /longer than 160 characters/],
      [{ text: '   ', language: 'el' }, /empty/],
      [{ text: 42, language: 'el' }, /must be a string/],
      ['not json', /Expected JSON/],
    ] as const) {
      const response = await call('speak-channel', 'el', elToken, body);
      const json = await getJson(response);
      assert(response.status === 200 && json.ok === false && pattern.test(String(json.error)), `Rejected ${JSON.stringify(body)}: ${JSON.stringify(json)}`);
    }
    assert(speaks.length === before, 'Invalid text never reaches Agora');

    // Unknown session in this process: found through the v3 session list (newest running).
    const otherToken = signSpeakToken(secret, 'listed-channel', 'hi', expiry);
    const listed = await getJson(await call('listed-channel', 'hi', otherToken, { text: 'नमस्ते', language: 'hi' }));
    assert(listed.ok === true && lists.length === 1 && /channel=listed-channel/.test(lists[0]) && /status=running/.test(lists[0]), 'List lookup by channel and running status: ' + lists[0]);
    assert(speaks.at(-1)!.path.endsWith('/sessions/listed-agent:speak'), 'Newest running session is used');

    // Agora failure: ok:false, nothing recorded.
    failSpeak = true;
    const failed = await getJson(await call('speak-channel', 'el', elToken, { text: 'Ευχαριστώ', language: 'el' }));
    assert(failed.ok === false && /Speaking failed/.test(String(failed.error)), 'Agora failure is reported to the model');
    failSpeak = false;

    // Browser read: speech token for the channel, lines after a sequence number.
    const read = (token: string | null, after = 0) => GET(new NextRequest(`http://localhost/api/coach-speak?channel=speak-channel&after=${after}`, { headers: token ? { authorization: `Bearer ${token}` } : {} }));
    assert((await read(null)).status === 401 && (await read(elToken)).status === 401, 'Reading needs the speech token, not the speak token');
    const lines = (await getJson(await read(signSpeechReadToken(secret, 'speak-channel', expiry)))).lines as { seq: number; text: string; agentId: string; language: string }[];
    assert(JSON.stringify(lines.map(({ text, agentId, language }) => [text, agentId, language])) === JSON.stringify([['Καλημέρα! Τι κάνετε;', 'speak-agent', 'el'], ['Με λένε Priya', 'speak-agent', 'el']]), 'Recorded lines: ' + JSON.stringify(lines));
    const later = (await getJson(await read(signSpeechReadToken(secret, 'speak-channel', expiry), lines[0].seq))).lines as unknown[];
    assert(later.length === 1, '`after` returns only newer lines');
  } finally {
    globalThis.fetch = originalFetch;
    clearSpeakSessions();
  }
}

async function main() {
  const id = '550e8400-e29b-41d4-a716-446655440000';
  assertStrict.equal(operationShortCode(id), 'o6nh7ZcyyrI');
  for (const invalid of [undefined, null, 42, '', id.toUpperCase(), id + '\n', id.replace('-4', '-3')]) {
    assertStrict.equal(operationShortCode(invalid), '');
  }
  await verifyRealTokenLifetimes();
  await verifyGenerateAgoraTokenRoute();
  await verifyGenerateAgoraTokenReplacesZeroUid();
  await verifyInviteAgentValidation();
  await verifyInviteAgentSuccess();
  await verifyStopConversationValidation();
  await verifyStopConversationSuccess();
  await verifyCoachSpeakRoute();

  console.log('API contract checks passed');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
