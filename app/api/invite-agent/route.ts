import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { AgoraClient, Agent, Area, GeminiLive } from 'agora-agents';
import { ConvoAITokenBuilder } from 'agora-token';
import { ClientStartRequest, AgentResponse } from '@/types/conversation';
import { DEFAULT_AGENT_UID, TOKEN_LIFETIME_SECONDS } from '@/lib/agora';
import {
  DEFAULT_SELECTION, LESSON_IDS, LEVELS, PRACTICE_LANGUAGES,
  SESSION_MODES, getPracticeLanguage, isLessonId, isLevelId, isPracticeLanguage, isSessionMode, transcriptionVocabulary, type LessonSelection,
} from '@/lib/lessons';
import { RUNTIME_PROFILE, resolveGeminiVoice } from '@/lib/runtime-profile';
import { getScenarioConfig, getScenarioPrompt, parseReviewTerms } from '@/lib/agent-config';
import { normalizeLearnerName } from '@/lib/learner-name';
import { SESSION_TOKEN_TTL_MS, buildProgressTool, getCoachToolsConfig, registerSession, signSessionToken } from '@/lib/coach-tools';

// agentUid identifies the AI in the RTC channel and shares its default with the client.
const agentUid = String(DEFAULT_AGENT_UID);

function requireEnv(name: string, hint = ''): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}${hint}`);
  return value;
}

/**
 * `params.language_codes` (English plus the practice language) is sent by
 * default. NEXT_GEMINI_LANGUAGE_CODES=off omits it, for debugging only.
 */
function geminiLanguageCodesEnabled(): boolean {
  return process.env.NEXT_GEMINI_LANGUAGE_CODES !== 'off';
}

/** Experimental input-transcription biasing, sent only when NEXT_GEMINI_CUSTOM_VOCABULARY=on. */
function geminiCustomVocabularyEnabled(): boolean {
  return process.env.NEXT_GEMINI_CUSTOM_VOCABULARY === 'on';
}

/**
 * Opt-in custom Gemini Live turn detection (NEXT_GEMINI_TURN_DETECTION=custom):
 * low start-of-speech and high end-of-speech sensitivity with 500 ms silence,
 * so a learner's turn closes promptly. Otherwise undefined: Gemini's default VAD.
 */
function geminiTurnDetection() {
  if (process.env.NEXT_GEMINI_TURN_DETECTION !== 'custom') return undefined;
  return {
    mode: 'server_vad' as const,
    server_vad_config: {
      prefix_padding_ms: 300,
      silence_duration_ms: 500,
      start_of_speech_sensitivity: 'START_SENSITIVITY_LOW' as const,
      end_of_speech_sensitivity: 'END_SENSITIVITY_HIGH' as const,
    },
  };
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

    // Validate required env vars on first request so misconfiguration surfaces
    // with a clear error message rather than a silent failure. Values are never logged.
    const appId = requireEnv('NEXT_PUBLIC_AGORA_APP_ID');
    const appCertificate = requireEnv('NEXT_AGORA_APP_CERTIFICATE');
    const geminiApiKey = requireEnv('NEXT_GEMINI_API_KEY', ' (Google AI Studio API key used by Gemini Live)');

    // --- 2. Build and start the agent ---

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
    });

    // Pipeline: speech-to-speech MLLM. Gemini Live hears the learner's audio and
    // speaks the coach's reply directly; there is no separate STT, LLM or TTS stage.
    // Instructions and greeting go on the vendor: agent-level instructions are
    // ignored in MLLM mode. Browser transcripts are Gemini's own transcriptions.
    const scenario = getScenarioConfig(selection, mode, learnerName);
    const pack = getPracticeLanguage(selection.language);
    // EXPERIMENTAL, UNVERIFIED: optional read-only progress tool (practice only).
    // Off by default; then the request is serialized exactly as without it.
    const tools = mode === 'practice' ? getCoachToolsConfig() : null;
    const toolExpiresAt = Date.now() + SESSION_TOKEN_TTL_MS;
    if (tools) registerSession(channel_name, selection, toolExpiresAt);
    const agent = new Agent({
      client,
      // RTM is required for transcript events in the browser client.
      // No business tools. enable_tools is true only for the experimental progress tool.
      advancedFeatures: { enable_rtm: true, enable_tools: Boolean(tools) },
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
      // No top-level turnDetection: its start/end-of-speech config belongs to the
      // cascading ASR pipeline. Turn detection is set on the MLLM vendor below.
    }).withMllm(
      new GeminiLive({
        apiKey: geminiApiKey,
        model: process.env.NEXT_GEMINI_LIVE_MODEL || RUNTIME_PROFILE.mllm.model,
        // Do not request a thinking budget. No documented "off" value exists;
        // omitting thinkingLevel leaves the provider's default behavior.
        // Optional per-pack voice, else the shared default.
        voice: resolveGeminiVoice(pack.voice),
        instructions: getScenarioPrompt(selection, mode, { reviewTerms, coachTool: Boolean(tools), learnerName }),
        ...(tools && { tools: [buildProgressTool(tools, channel_name, signSessionToken(tools.secret, 'tool', channel_name, toolExpiresAt))] }),
        greetingMessage: scenario.greeting,
        // Language hints, on by default (not a recognition guarantee): English plus
        // the practice language as a BCP-47 code from Google's Live API language
        // table (pt is pt-BR). SDK 2.16.1 sends params.language_codes for Gemini
        // 4 Live too. NEXT_GEMINI_LANGUAGE_CODES=off omits it (debugging escape hatch).
        ...(geminiLanguageCodesEnabled() && { languageCodes: ['en', pack.geminiCode] }),
        // EXPERIMENTAL, opt-in (NEXT_GEMINI_CUSTOM_VOCABULARY=on): bias input
        // transcription toward this lesson's six expressions. Google documents
        // input_audio_transcription.custom_vocabulary for gemini-3.8-live; Agora
        // does not document passing it through, so it is off by default.
        ...(geminiCustomVocabularyEnabled() && { additionalParams: { input_audio_transcription: { custom_vocabulary: transcriptionVocabulary(selection) } } }),
        transcribeUser: true,
        transcribeAgent: true,
        inputModalities: ['audio'],
        outputModalities: ['audio'],
        // Turn detection: Gemini's default server VAD (no turn_detection block).
        // A custom block that never closed the learner's turn left the coach
        // silent after its greeting. NEXT_GEMINI_TURN_DETECTION=custom opts in
        // to a tuned server_vad block (see geminiTurnDetection above).
        ...(geminiTurnDetection() && { turnDetection: geminiTurnDetection() }),
      }),
    );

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

    return NextResponse.json({
      agent_id: agentId,
      create_ts: Math.floor(Date.now() / 1000),
      state: 'RUNNING',
      ...(tools && { progress_token: signSessionToken(tools.secret, 'browser', channel_name, toolExpiresAt), progress_expires_at: toolExpiresAt }),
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
