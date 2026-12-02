import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { AgoraClient, Agent, AresSTT, Area, GeminiTTS } from 'agora-agents';
import { ConvoAITokenBuilder } from 'agora-token';
import { ClientStartRequest, AgentResponse } from '@/types/conversation';
import { DEFAULT_AGENT_UID, TOKEN_LIFETIME_SECONDS } from '@/lib/agora';
import {
  DEFAULT_SELECTION, LESSON_IDS, LEVELS, PRACTICE_LANGUAGES,
  SESSION_MODES, getPracticeLanguage, isLessonId, isLevelId, isPracticeLanguage, isSessionMode, recognitionKeywords, type LessonSelection,
} from '@/lib/lessons';
import { RUNTIME_PROFILE, recognitionLanguages, resolveTtsVoice } from '@/lib/runtime-profile';
import { FAILURE_MESSAGE, getScenarioConfig, getScenarioPrompt, parseReviewTerms } from '@/lib/agent-config';
import { normalizeLearnerName } from '@/lib/learner-name';
import { SESSION_TOKEN_TTL_MS, buildProgressTool, getCoachToolsConfig, registerSession, signSessionToken } from '@/lib/coach-tools';
import { buildSpeakTool, getSpeakToolConfig, registerSpeakAgent, signSpeakToken, signSpeechReadToken } from '@/lib/speak-tool';
import { buildLlm, resolveLlmSelection } from '@/lib/llm-providers';
import { withRecognitionLanguages } from '@/lib/recognition';

// agentUid identifies the AI in the RTC channel and shares its default with the client.
const agentUid = String(DEFAULT_AGENT_UID);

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
    // Gemini TTS speaks every session; the same key serves the Gemini LLM and the recap.
    const geminiApiKey = requireEnv('NEXT_GEMINI_API_KEY', ' (Google AI Studio API key used by Gemini TTS, the default Gemini coach model and the recap)');
    // The coach model: NEXT_LLM_PROVIDER (default gemini) and that provider's key.
    const llmSelection = resolveLlmSelection();
    if (typeof llmSelection === 'string') throw new Error(llmSelection);
    // The speak tool is how target-language speech is produced, so it is required.
    const speakConfig = getSpeakToolConfig();
    if (typeof speakConfig === 'string') throw new Error(speakConfig);

    // --- 2. Build and start the agent ---

    const pack = getPracticeLanguage(selection.language);
    // The explicit builder avoids the SDK 2.14 / agora-token 2.0.7
    // positional-argument mismatch that otherwise creates a one-second token.
    const token = ConvoAITokenBuilder.buildToken(
      appId, appCertificate, channel_name, agentUid,
      TOKEN_LIFETIME_SECONDS, TOKEN_LIFETIME_SECONDS,
    );
    // AgoraClient authenticates API calls to the Agora Conversational AI service.
    // area: change to Area.EU or Area.AP for European or Asia-Pacific deployments.
    const client = new AgoraClient({
      area: Area.US,
      appId,
      appCertificate,
      authToken: token,
      // Hard language limit for recognition: ARES hears only English plus the
      // practice language ("en-US,el-GR"); see lib/recognition.ts.
      fetch: withRecognitionLanguages(recognitionLanguages(pack.recognitionLocale)),
    });

    // Pipeline: Agora ARES STT → coach model → Gemini TTS, plus the speak tool.
    // English coaching is the model's normal reply. Target-language text goes
    // through `speak` → /api/coach-speak → Agora's speak endpoint, so it reaches
    // TTS as its own request in that language.
    const scenario = getScenarioConfig(selection, mode, learnerName);
    const toolExpiresAt = Date.now() + SESSION_TOKEN_TTL_MS;
    const speakTool = buildSpeakTool(speakConfig, pack, channel_name, signSpeakToken(speakConfig.secret, channel_name, pack.id, toolExpiresAt));
    // EXPERIMENTAL, UNVERIFIED: optional read-only progress tool (practice only).
    const progress = mode === 'practice' ? getCoachToolsConfig() : null;
    if (progress) registerSession(channel_name, selection, toolExpiresAt);
    const tools = [speakTool, ...(progress ? [buildProgressTool(progress, channel_name, signSessionToken(progress.secret, 'tool', channel_name, toolExpiresAt))] : [])];

    const agent = new Agent({
      client,
      // RTM is required for transcript events in the browser client.
      // enable_tools lets Agora execute the inline REST tools in llm.tools.
      advancedFeatures: { enable_rtm: true, enable_tools: true },
      // Required for browser RTM events:
      // - data_channel: 'rtm' enables RTM delivery path for state/metrics/errors
      // - enable_error_message emits AGENT_ERROR payloads
      // - enable_metrics emits AGENT_METRICS latency payloads
      parameters: {
        // web client → ultra-low-latency chorus profile
        audio_scenario: 'chorus',
        data_channel: 'rtm',
        enable_error_message: true,
        enable_metrics: true,
      },
      // VAD turn detection. With more than one ARES language Agora uses VAD for
      // end of speech (semantic end-of-speech is English/Chinese only).
      turnDetection: {
        config: {
          start_of_speech: {
            mode: 'vad',
            vad_config: {
              interrupt_duration_ms: RUNTIME_PROFILE.turnDetection.interruptDurationMs,
              prefix_padding_ms: RUNTIME_PROFILE.turnDetection.prefixPaddingMs,
            },
          },
          end_of_speech: {
            mode: 'vad',
            vad_config: { silence_duration_ms: RUNTIME_PROFILE.turnDetection.silenceDurationMs },
          },
        },
      },
    })
      // Agora-managed ARES; the lesson's six expressions are recognition keywords.
      .withStt(new AresSTT({ keywords: recognitionKeywords(selection) }))
      .withLlm(buildLlm(llmSelection, {
        systemPrompt: getScenarioPrompt(selection, mode, { reviewTerms, coachTool: Boolean(progress), learnerName }),
        greeting: scenario.greeting,
        failureMessage: FAILURE_MESSAGE,
        tools,
      }))
      // One voice for the session; Gemini TTS detects each request's language.
      .withTts(new GeminiTTS({
        apiKey: geminiApiKey,
        model: RUNTIME_PROFILE.tts.model,
        voice: resolveTtsVoice(pack.voice),
        style: RUNTIME_PROFILE.tts.style,
      }));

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
      expiresIn: TOKEN_LIFETIME_SECONDS,
      debug: false, // enable debug to show restful API calls in the console
    });

    const agentId = await session.start();
    // The speak route needs the running agent's id for this channel.
    registerSpeakAgent(channel_name, agentId, toolExpiresAt);

    return NextResponse.json({
      agent_id: agentId,
      create_ts: Math.floor(Date.now() / 1000),
      state: 'RUNNING',
      speech_token: signSpeechReadToken(speakConfig.secret, channel_name, toolExpiresAt),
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
