import { createRequire } from 'node:module';
import { AgoraClient, Agent } from 'agora-agents';
import { RtcTokenBuilder } from 'agora-token';
import { NextRequest } from 'next/server';
import { getLesson, getPracticeLanguage, recognitionKeywords, type LessonSelection } from '../lib/lessons';
import { clearSpeakSessions, registerSpeakAgent, signSpeakToken, signSpeechReadToken } from '../lib/speak-tool';
import { getScenarioConfig, getScenarioPrompt } from '../lib/agent-config';
import { systemPromptText } from '../lib/llm-providers';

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
    const path = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url).pathname;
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
  verifyCascadeWireFormat(joins);
  console.log('Decoded real token lifetimes (seconds):', lifetimes);
  for (const label of ['browser', 'start-rest', 'agent-rtc-rtm', 'stop-rest']) {
    assert(lifetimes[label] === 600, label + ': token lifetime must be ten minutes, got ' + lifetimes[label]);
  }
}

function verifyCascadeWireFormat(joins: { name: string; properties: Record<string, unknown> }[]) {
  assert(joins.length === 4, 'Expected four intercepted /join requests, got ' + joins.length);
  const expected: [LessonSelection, string][] = [
    [{ language: 'es', level: 'beginner', lessonId: 'greetings' }, 'expiry-regression'],
    [{ language: 'es', level: 'beginner', lessonId: 'ordering' }, 'expiry-regression'],
    [{ language: 'el', level: 'beginner', lessonId: 'where-you-live' }, 'greek-channel'],
    [{ language: 'hi', level: 'beginner', lessonId: 'asking-for-help' }, 'hindi-channel'],
  ];
  assert(new Set(joins.map(({ name }) => name)).size === joins.length, 'Agent names must be unique across restarts on one channel');
  joins.forEach(({ properties }, index) => {
    const [selection, channel] = expected[index];
    const pack = getPracticeLanguage(selection.language);
    const lesson = getLesson(selection);
    assert(properties.channel === channel, 'Channel must be preserved');
    assert(!('mllm' in properties), 'Cascading request must not send mllm');
    // ASR: Agora ARES limited to English plus the practice language, lesson keywords.
    const asr = properties.asr as { vendor?: string; language?: string; keywords?: string[] };
    assert(asr?.vendor === 'ares', 'asr.vendor must be ares');
    assert(asr.language === `en-US,${pack.recognitionLocale}`, `asr.language must be English plus ${pack.id} only, got ${asr.language}`);
    assert(JSON.stringify(asr.keywords) === JSON.stringify(recognitionKeywords(selection)), 'asr.keywords are the lesson expressions');
    // LLM: Gemini by default, prompt in system_messages, speak tool in llm.tools.
    const llm = properties.llm as { style?: string; url?: string; params?: Record<string, unknown>; system_messages?: Record<string, unknown>[]; greeting_message?: string; tools?: { type: string; function: { name: string }; server: { url: string; method: string; headers: Record<string, string>; body: Record<string, unknown> } }[] };
    assert(llm?.style === 'gemini' && llm.params?.model === 'gemini-3.6-flash', 'Default coach model is Gemini gemini-3.6-flash');
    assert(llm.url?.startsWith('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:streamGenerateContent?alt=sse&key='), 'Gemini stream URL with the server key');
    const prompt = systemPromptText(llm.system_messages) ?? '';
    assert(llm.system_messages?.length === 1 && prompt === getScenarioPrompt(selection), 'llm.system_messages carries the selected lesson prompt');
    assert(JSON.stringify(llm.system_messages) === JSON.stringify([{ role: 'user', parts: [{ text: prompt }] }]), 'Gemini style: system_messages are Gemini Content objects (parts, role user), as on Agora\'s Gemini page');
    assert(JSON.stringify(llm.params) === JSON.stringify({ model: 'gemini-3.6-flash' }), 'Gemini params carry only the model (no max_output_tokens: thinking counts against it)');
    assert(prompt.includes(lesson.title) && lesson.vocabulary.every(({ text }) => prompt.includes(text)), 'Prompt carries the selected lesson');
    assert(llm.greeting_message === getScenarioConfig(selection).greeting, 'Greeting is set on the LLM');
    assert(llm.tools?.length === 1 && llm.tools[0].type === 'function' && llm.tools[0].function.name === 'speak', 'llm.tools is exactly the speak tool');
    assert(llm.tools[0].server.url === `https://coach.example.ngrok.app/api/coach-speak?channel=${channel}&lang=${pack.id}`, 'Speak tool URL targets this app with channel and language');
    assert(llm.tools[0].server.method === 'POST' && llm.tools[0].server.headers.Authorization.startsWith('Bearer '), 'Speak tool posts with a bearer token');
    assert((properties.advanced_features as { enable_rtm?: boolean; enable_tools?: boolean })?.enable_tools === true, 'enable_tools must be on for the speak tool');
    // TTS: Gemini TTS.
    const tts = properties.tts as { vendor?: string; params?: Record<string, unknown> };
    assert(tts?.vendor === 'gemini' && tts.params?.model === 'gemini-3.8-flash-tts' && tts.params?.voice === 'Aoede', 'tts is Gemini 3.8 Flash TTS with the shared voice');
    assert(tts.params?.api_key === 'synthetic-gemini-key', 'The Gemini key is sent only inside the Agora REST body');
    const turn = properties.turn_detection as { config?: { end_of_speech?: { mode?: string } } };
    assert(turn?.config?.end_of_speech?.mode === 'vad', 'VAD end of speech');
    assert((properties.advanced_features as { enable_rtm?: boolean })?.enable_rtm === true, 'RTM must stay enabled');
    const parameters = properties.parameters as Record<string, unknown>;
    assert(parameters.data_channel === 'rtm' && parameters.enable_error_message === true && parameters.enable_metrics === true, 'RTM event parameters must be preserved');
    assert(JSON.stringify(properties.remote_rtc_uids) === '["4321"]', 'remote_rtc_uids must be the requester');
    assert(properties.idle_timeout === 30, 'idle_timeout preserved');
  });
  const redacted = JSON.parse(JSON.stringify(joins[2].properties)) as Record<string, Record<string, unknown> & { params?: Record<string, unknown>; tools?: { server: { headers: Record<string, string> } }[] }>;
  redacted.llm.url = String(redacted.llm.url).replace(/key=[^&]+/, 'key=<redacted>');
  redacted.llm.system_messages = ['<lesson prompt>'] as unknown as Record<string, unknown>;
  redacted.llm.tools![0].server.headers.Authorization = 'Bearer <redacted>';
  redacted.tts.params!.api_key = '<redacted>';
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
    if (url.pathname.endsWith('/speak')) {
      speaks.push({ path: url.pathname, body: JSON.parse(String(init?.body)) });
      if (failSpeak) return Response.json({ detail: 'agent not found', reason: 'NotFound' }, { status: 404 });
      return Response.json({ agent_id: 'speak-agent', channel: 'speak-channel', start_ts: 1 });
    }
    if (url.pathname.endsWith('/agents') && init?.method === 'GET') {
      lists.push(url.search);
      return Response.json({ data: { count: 1, list: [{ agent_id: 'listed-agent', status: 'RUNNING', start_ts: 5 }, { agent_id: 'older-agent', status: 'RUNNING', start_ts: 1 }] }, meta: {} });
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

    // Accepted: Agora speak endpoint with APPEND, interruptable, the cleaned text.
    const ok = await call('speak-channel', 'el', elToken, { text: '  Καλημέρα!\nΤι κάνετε;  ', language: 'el', tool_call_id: 'call-1' });
    const okBody = await getJson(ok);
    assert(ok.status === 200 && okBody.ok === true && okBody.status === 'queued', 'Valid speak is queued: ' + JSON.stringify(okBody));
    assert(/end your turn/.test(String(okBody.instruction)), 'The result tells the model to end its turn');
    assert((speaks.length as number) === 1 && speaks[0].path.endsWith('/agents/speak-agent/speak'), 'Speak goes to the registered agent');
    assert(JSON.stringify(speaks[0].body) === JSON.stringify({ text: 'Καλημέρα! Τι κάνετε;', priority: 'APPEND', interruptable: true }), 'Speak body: ' + JSON.stringify(speaks[0].body));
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

    // Unknown agent in this process: found through Agora's list endpoint (newest running).
    const otherToken = signSpeakToken(secret, 'listed-channel', 'hi', expiry);
    const listed = await getJson(await call('listed-channel', 'hi', otherToken, { text: 'नमस्ते', language: 'hi' }));
    assert(listed.ok === true && lists.length === 1 && /channel=listed-channel/.test(lists[0]) && /state=2/.test(lists[0]), 'List lookup by channel and RUNNING state');
    assert(speaks.at(-1)!.path.endsWith('/agents/listed-agent/speak'), 'Newest running agent is used');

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
