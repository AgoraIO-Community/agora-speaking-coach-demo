import { randomInt, randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { AgoraClient, Agent, AresSTT } from 'agora-agents';
import { ConvoAITokenBuilder } from 'agora-token';
import { ClientStartRequest, AgentResponse } from '@/types/conversation';
import { TOKEN_LIFETIME_SECONDS } from '@/lib/agora';
import {
  DEFAULT_SELECTION, LESSON_IDS, LEVELS, PRACTICE_LANGUAGES,
  SESSION_MODES, getPracticeLanguage, isLessonId, isLevelId, isPracticeLanguage, isSessionMode, recognitionKeywords, type LessonSelection,
} from '@/lib/lessons';
import { RUNTIME_PROFILE, recognitionLanguages } from '@/lib/runtime-profile';
import { FAILURE_MESSAGE, getScenarioConfig, getScenarioPrompt, parseReviewTerms } from '@/lib/agent-config';
import { normalizeLearnerName } from '@/lib/learner-name';
import { SESSION_TOKEN_TTL_MS, buildProgressTool, getCoachToolsConfig, registerSession, signSessionToken } from '@/lib/coach-tools';
import { buildSpeakTool, getSpeakToolConfig, registerSpeakAgent, signSpeakToken, signSpeechReadToken } from '@/lib/speak-tool';
import { buildLlm, resolveLlmSelection } from '@/lib/llm-providers';
import { buildManagedTts } from '@/lib/tts-providers';
import { withRecognitionLanguages } from '@/lib/recognition';

function requireEnv(name: string, hint = ''): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}${hint}`);
  return value;
}

/**
 * Validates the lesson selection. Omitted fields fall back to DEFAULT_SELECTION;
 * an invalid field returns an error message naming it.
 */
function parseSelection(body: Partial<ClientStartRequest>): LessonSelection | string {
  const { practice_language: language = DEFAULT_SELECTION.language, level = DEFAULT_SELECTION.level, lesson_id: lessonId = DEFAULT_SELECTION.lessonId } = body;
  const unsupported = (field: string, value: unknown, supported: readonly string[]) =>
    `Unsupported ${field}: ${JSON.stringify(value)}. Supported: ${supported.join(', ')}`;
  if (!isPracticeLanguage(language)) return unsupported('practice_language', language, PRACTICE_LANGUAGES.map(({ id }) => id));
  if (!isLevelId(level)) return unsupported('level', level, LEVELS.map(({ id }) => id));
  if (!isLessonId(lessonId)) return unsupported('lesson_id', lessonId, LESSON_IDS);
  return { language, level, lessonId };
}

export async function POST(request: NextRequest) {
  try {
    // --- 1. Parse and validate the request ---

    const body: Partial<ClientStartRequest> = await request.json();
    const { requester_id, channel_name } = body;

    if (!channel_name || !requester_id) {
      return NextResponse.json(
        { error: 'channel_name and requester_id are required' },
        { status: 400 },
      );
    }
    const selection = parseSelection(body);
    if (typeof selection === 'string') return NextResponse.json({ error: selection }, { status: 400 });
    // Practice by default; the scene round restarts the coach on the same channel with mode 'scene'.
    const mode: unknown = body.mode === undefined ? 'practice' : body.mode;
    if (!isSessionMode(mode)) {
      return NextResponse.json({ error: `Unsupported mode: ${JSON.stringify(mode)}. Supported: ${SESSION_MODES.join(', ')}` }, { status: 400 });
    }
    // Review on revisit: this lesson's cards the learner said in an earlier session (practice only).
    const reviewTerms = parseReviewTerms(body.review_terms, selection);
    if (typeof reviewTerms === 'string') return NextResponse.json({ error: reviewTerms }, { status: 400 });
    // Optional display name for this session's prompt only. Invalid or empty is
    // treated as absent (never a 400) and the value is never logged.
    const learnerName = normalizeLearnerName(body.learner_name);

    // Validate required configuration on every start so a missing value surfaces
    // as a clear error naming the variable. Values are never logged.
    const appId = requireEnv('NEXT_PUBLIC_AGORA_APP_ID');
    const appCertificate = requireEnv('NEXT_AGORA_APP_CERTIFICATE');
    // The default GPT-4.1 mini coach and managed TTS need no provider keys.
    const llmSelection = resolveLlmSelection();
    if (typeof llmSelection === 'string') throw new Error(llmSelection);
    // Without a callback URL, the managed voice reads both languages directly.
    const speakConfig = process.env.NEXT_PUBLIC_BASE_URL?.trim() ? getSpeakToolConfig() : null;
    if (typeof speakConfig === 'string') throw new Error(speakConfig);

    // --- 2. Build and start the agent ---

    const pack = getPracticeLanguage(selection.language);
    // RTM identities span channels under one App ID. Browser UIDs are below 10,000,000.
    let agentUid: string;
    do {
      agentUid = String(randomInt(10_000_000, 0x8000_0000));
    } while (Number(agentUid) === Number(requester_id));

    // One short-lived token signs both the v3 REST request and the agent's
    // RTC + RTM join, so neither outlives TOKEN_LIFETIME_SECONDS.
    const token = ConvoAITokenBuilder.buildToken(
      appId, appCertificate, channel_name, agentUid,
      TOKEN_LIFETIME_SECONDS, TOKEN_LIFETIME_SECONDS,
    );
    // AgoraClient authenticates API calls to the Agora Conversational AI v3 API
    // (https://agents.api.agora.io by default).
    const client = new AgoraClient({
      appId,
      appCertificate,
      authToken: token,
      // Hard language limit for recognition: ARES hears only English plus the
      // practice language ("en-US,el-GR"); see lib/recognition.ts.
      fetch: withRecognitionLanguages(recognitionLanguages(pack.recognitionLocale)),
    });

    const scenario = getScenarioConfig(selection, mode, learnerName);
    const toolExpiresAt = Date.now() + SESSION_TOKEN_TTL_MS;
    const tools = [];
    if (speakConfig) {
      const signature = signSpeakToken(speakConfig.secret, channel_name, pack.id, toolExpiresAt);
      tools.push(buildSpeakTool(speakConfig, pack, channel_name, signature));
    }
    const progress = mode === 'practice' ? getCoachToolsConfig() : null;
    if (progress) {
      registerSession(channel_name, selection, toolExpiresAt);
      const signature = signSessionToken(progress.secret, 'tool', channel_name, toolExpiresAt);
      tools.push(buildProgressTool(progress, channel_name, signature));
    }

    const agent = new Agent({
      client,
      // The coach prompt and greeting. Agora formats the prompt for the selected
      // LLM's message style (OpenAI, Anthropic or Gemini).
      instructions: getScenarioPrompt(selection, mode, { reviewTerms, coachTool: Boolean(progress), learnerName, directSpeech: !speakConfig }),
      greeting: scenario.greeting,
      // v3 sessions always deliver transcripts, state, metrics and errors over RTM,
      // and Agora executes the inline REST tools whenever llm.tools is set.
      // VAD turn detection. With more than one ARES language Agora uses VAD for
      // end of speech (semantic end-of-speech is English/Chinese only).
      turnDetection: {
        startOfSpeech: {
          type: 'vad',
          interruptDurationMs: RUNTIME_PROFILE.turnDetection.interruptDurationMs,
          prefixPaddingMs: RUNTIME_PROFILE.turnDetection.prefixPaddingMs,
        },
        endOfSpeech: { type: 'vad', silenceDurationMs: RUNTIME_PROFILE.turnDetection.silenceDurationMs },
      },
    })
      // Agora-managed ARES; the lesson's six expressions are recognition keywords.
      .withStt(new AresSTT({ keywords: recognitionKeywords(selection) }))
      .withLlm(buildLlm(llmSelection, {
        failureMessage: FAILURE_MESSAGE,
        tools,
      }))
      .withTts(buildManagedTts());

    // remoteUids restricts the agent to only process audio from this user, so the
    // agent's own published audio is never fed back as input.
    // Choosing another lesson stops the agent and invites a new one on the same
    // channel, so each start gets a unique agent name (names are unique per project).
    const session = agent.createSession({
      name: `coach-${Date.now().toString(36)}-${randomUUID().slice(0, 8)}`,
      channel: channel_name,
      token,
      agentUid,
      remoteUids: [requester_id],
      idleTimeout: 30,
      maxDuration: TOKEN_LIFETIME_SECONDS, // the agent's token expires with this session
      audioScenario: 'chorus', // web client → ultra-low-latency chorus profile
      debug: false, // enable debug to show restful API calls in the console
    });

    const agentId = await session.start();
    // The speak route needs the running agent's id for this channel.
    if (speakConfig) registerSpeakAgent(channel_name, agentId, toolExpiresAt);

    return NextResponse.json({
      agent_id: agentId,
      create_ts: Math.floor(Date.now() / 1000),
      state: 'RUNNING',
      agent_uid: agentUid,
      written_feedback: Boolean(process.env.NEXT_GEMINI_API_KEY?.trim()),
      ...(speakConfig && { speech_token: signSpeechReadToken(speakConfig.secret, channel_name, toolExpiresAt) }),
      ...(progress && { progress_token: signSessionToken(progress.secret, 'browser', channel_name, toolExpiresAt), progress_expires_at: toolExpiresAt }),
    } as AgentResponse);
  } catch (error) {
    // Log the message only: SDK error objects can carry request details.
    console.error('Error starting conversation:', error instanceof Error ? error.message : error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Failed to start conversation',
      },
      { status: 500 },
    );
  }
}
