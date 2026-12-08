import { createRequire } from 'node:module';
import { Agent } from 'agora-agents';
import { RtcTokenBuilder } from 'agora-token';
import { NextRequest } from 'next/server';
import { getLesson, getPracticeLanguage, type LessonSelection } from '../lib/lessons';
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
delete process.env.NEXT_GEMINI_LIVE_MODEL;
delete process.env.NEXT_GEMINI_TURN_DETECTION;
delete process.env.NEXT_GEMINI_LANGUAGE_CODES;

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
      sessionConfig.agentUid === '123456',
      'POST /api/invite-agent should use the shared default agent UID',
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
  const { POST: stopConversation } = await import('../app/api/stop-conversation/route');
  const originalFetch = globalThis.fetch;
  let stopped = false;
  globalThis.fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    assert(url.hostname === 'us-west-1-preview.ai.agora.io', 'Stop must use Gemini preview');
    assert(url.pathname.endsWith('/agents/mock-agent-id/leave'), 'Stop must preserve agent ID');
    assert(new Headers(init?.headers).get('agora-feature') === 'gemini', 'Stop must send feature header');
    stopped = true;
    return new Response(null, { status: 200 });
  };
  try {
    const response = await stopConversation(new NextRequest('http://localhost/api/stop-conversation', {
      method: 'POST', body: JSON.stringify({ agent_id: 'mock-agent-id' }),
    }));
    assert(response.status === 200 && (await getJson(response)).success === true && stopped, 'Stop must complete via preview transport');
  } finally {
    globalThis.fetch = originalFetch;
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
  };
  const { GET } = await import('../app/api/generate-agora-token/route');
  const clientResponse = await GET(new NextRequest('http://localhost/api/generate-agora-token?uid=4321&channel=expiry-regression'));
  inspect('browser', (await getJson(clientResponse)).token);
  const originalFetch = globalThis.fetch;
  const joins: { name: string; properties: Record<string, unknown> }[] = [];
  globalThis.fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    const path = url.pathname;
    assert(url.hostname === 'us-west-1-preview.ai.agora.io', 'Gemini 4 start and stop must both use the preview host');
    assert(new Headers(init?.headers).get('agora-feature') === 'gemini', 'Gemini 4 start and stop must send the preview feature header');
    const authorization = new Headers(init?.headers).get('Authorization');
    assert(typeof authorization === 'string' && authorization.startsWith('agora token='), 'SDK request must use server-only Agora token auth');
    inspect(path.endsWith('/join') ? 'start-rest' : 'stop-rest', authorization.slice('agora token='.length));
    if (path.endsWith('/join')) {
      const body = JSON.parse(String(init?.body)) as { name: string; properties: Record<string, unknown> & { token: string } };
      inspect('agent-rtc-rtm', body.properties.token);
      joins.push(body);
      return Response.json({ agent_id: 'expiry-regression-agent', state: 'RUNNING' });
    }
    assert(path.endsWith('/leave'), 'Unexpected SDK network request in offline expiry regression: ' + path);
    return new Response(null, { status: 200 });
  };
  try {
    const { POST: invite } = await import('../app/api/invite-agent/route');
    const response = await invite(new NextRequest('http://localhost/api/invite-agent', {
      method: 'POST', body: JSON.stringify({ requester_id: '4321', channel_name: 'expiry-regression', practice_language: 'es', level: 'beginner', lesson_id: 'greetings' }),
    }));
    assert(response.status === 200, 'Real SDK start serialization should succeed with an intercepted transport');
    // Choosing another lesson on screen restarts the agent on the same channel.
    for (const [practice_language, lesson_id, channel_name] of [
      ['es', 'ordering', 'expiry-regression'],
      ['el', 'where-you-live', 'greek-channel'],
      ['hi', 'asking-for-help', 'hindi-channel'],
      ...['fr', 'de', 'pt', 'ja', 'ko'].map(language => [language, 'greetings', `${language}-channel`]),
    ]) {
      const next = await invite(new NextRequest('http://localhost/api/invite-agent', {
        method: 'POST', body: JSON.stringify({ requester_id: '4321', channel_name, practice_language, level: 'beginner', lesson_id }),
      }));
      assert(next.status === 200, `Real SDK serialization should succeed for ${practice_language}/${lesson_id}`);
    }
    const { POST: stop } = await import('../app/api/stop-conversation/route');
    const stopped = await stop(new Request('http://localhost/api/stop-conversation', {
      method: 'POST', body: JSON.stringify({ agent_id: 'expiry-regression-agent' }),
    }));
    assert(stopped.status === 200, 'Real SDK stop serialization should succeed with an intercepted transport');
  } finally {
    globalThis.fetch = originalFetch;
  }
  verifyMllmWireFormat(joins);
  console.log('Decoded real token lifetimes (seconds):', lifetimes);
  for (const label of ['browser', 'start-rest', 'agent-rtc-rtm', 'stop-rest']) {
    assert(lifetimes[label] === 600, label + ': token lifetime must be ten minutes, got ' + lifetimes[label]);
  }
}

function verifyMllmWireFormat(joins: { name: string; properties: Record<string, unknown> }[]) {
  assert(joins.length === 9, 'Expected all eight languages plus a lesson restart, got ' + joins.length);
  const expected: [LessonSelection, string][] = [
    [{ language: 'es', level: 'beginner', lessonId: 'greetings' }, 'expiry-regression'],
    [{ language: 'es', level: 'beginner', lessonId: 'ordering' }, 'expiry-regression'],
    [{ language: 'el', level: 'beginner', lessonId: 'where-you-live' }, 'greek-channel'],
    [{ language: 'hi', level: 'beginner', lessonId: 'asking-for-help' }, 'hindi-channel'],
    ...(['fr', 'de', 'pt', 'ja', 'ko'] as const).map((language): [LessonSelection, string] => [{ language, level: 'beginner', lessonId: 'greetings' }, `${language}-channel`]),
  ];
  assert(new Set(joins.map(({ name }) => name)).size === joins.length, 'Agent names must be unique across restarts on one channel');
  joins.forEach(({ properties }, index) => {
    const [selection, channel] = expected[index];
    const pack = getPracticeLanguage(selection.language);
    const lesson = getLesson(selection);
    const mllm = properties.mllm as { vendor?: string; enable?: boolean; api_key?: string; params?: Record<string, unknown>; input_modalities?: string[]; output_modalities?: string[]; greeting_message?: string; turn_detection?: Record<string, unknown> };
    assert(properties.channel === channel, 'Channel must be preserved');
    assert(mllm?.vendor === 'gemini' && !('enable' in mllm), 'Use gemini without mllm.enable (SDK metrics compatibility)');
    assert((properties.advanced_features as { enable_mllm?: boolean })?.enable_mllm === true, 'SDK must enable MLLM via advanced_features');
    assert(mllm.api_key === 'synthetic-gemini-key', 'The server-side Gemini key is sent only inside the Agora REST body');
    assert(mllm.params?.model === 'gemini-4-live', 'Default model must be Gemini 4 Live');
    assert(!('thinking_level' in (mllm.params ?? {})), 'Do not request a thinking budget');
    assert(JSON.stringify(mllm.params?.language_codes) === JSON.stringify(['en', pack.geminiCode]), `language_codes (English plus the practice language) are sent by default for ${pack.id}: ` + JSON.stringify(mllm.params?.language_codes));
    const instructions = String(mllm.params?.instructions ?? '');
    assert(instructions === getScenarioPrompt(selection), 'mllm.params.instructions must be the selected lesson prompt');
    assert(instructions.includes(lesson.title) && lesson.vocabulary.every(({ text }) => instructions.includes(text)), 'Instructions carry the selected lesson');
    assert(mllm.greeting_message === getScenarioConfig(selection).greeting, 'Greeting is set on the vendor');
    assert(mllm.params?.transcribe_user === true && mllm.params?.transcribe_agent === true, 'Both transcriptions must be on');
    assert(JSON.stringify(mllm.input_modalities) === '["audio"]' && JSON.stringify(mllm.output_modalities) === '["audio"]', 'Audio in, audio out');
    assert(mllm.turn_detection === undefined, "Gemini's default server VAD: no turn_detection block unless NEXT_GEMINI_TURN_DETECTION=custom");
    for (const key of ['asr', 'llm', 'tts', 'turn_detection']) {
      assert(!(key in properties), `MLLM request must not send top-level ${key}`);
    }
    assert((properties.advanced_features as { enable_rtm?: boolean })?.enable_rtm === true, 'RTM must stay enabled');
    const parameters = properties.parameters as Record<string, unknown>;
    assert(parameters.data_channel === 'rtm' && parameters.enable_error_message === true && parameters.enable_metrics === true, 'RTM event parameters must be preserved');
    assert(JSON.stringify(properties.remote_rtc_uids) === '["4321"]', 'remote_rtc_uids must be the requester');
    assert(properties.idle_timeout === 30, 'idle_timeout preserved');
  });
  const redacted = JSON.parse(JSON.stringify((joins[2].properties as { mllm: Record<string, unknown> }).mllm));
  redacted.api_key = '<redacted>';
  console.log('Serialized mllm (el / where-you-live):', JSON.stringify(redacted, null, 2));
}

async function main() {
  await verifyRealTokenLifetimes();
  await verifyGenerateAgoraTokenRoute();
  await verifyGenerateAgoraTokenReplacesZeroUid();
  await verifyInviteAgentValidation();
  await verifyInviteAgentSuccess();
  await verifyStopConversationValidation();
  await verifyStopConversationSuccess();

  console.log('API contract checks passed');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
