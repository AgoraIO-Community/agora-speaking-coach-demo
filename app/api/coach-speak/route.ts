import { NextResponse, type NextRequest } from 'next/server';
import { AgoraClient } from 'agora-agents';
import { ConvoAITokenBuilder } from 'agora-token';
import { TOKEN_LIFETIME_SECONDS } from '@/lib/agora';
import { bearer } from '@/lib/coach-tools';
import { getPracticeLanguage, isPracticeLanguage } from '@/lib/lessons';
import { RUNTIME_PROFILE } from '@/lib/runtime-profile';
import {
  getSpeakAgent, getSpeakToolConfig, readSpokenLines, recordSpokenLine, registerSpeakAgent, validateSpeakText,
  verifySpeakToken, verifySpeechReadToken,
} from '@/lib/speak-tool';

// The `speak` tool endpoint (see lib/speak-tool.ts).
// - POST from Agora's cloud (the coach model called `speak`):
//   ?channel=<channel>&lang=<pack id>, Authorization: Bearer <speak token>,
//   body { text, language, tool_call_id }. The token binds channel and language.
//   Valid text is sent to the v3 session speak action (if_busy queue) and recorded.
//   Content problems return 200 { ok: false, error } so the model can correct
//   itself; the model reads the JSON result.
// - GET from the browser: ?channel=<channel>&after=<seq>, Authorization:
//   Bearer <speech_token from the invite response>. Returns the spoken lines.
const unauthorized = () => NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
const noStore = { 'Cache-Control': 'no-store' };
const toolResult = (body: Record<string, unknown>) => NextResponse.json(body, { headers: noStore });

function agoraClient(appId: string, appCertificate: string) {
  // Conversational AI v3 API (https://agents.api.agora.io by default), as in the invite route.
  return new AgoraClient({
    appId,
    appCertificate,
    authToken: ConvoAITokenBuilder.buildToken(appId, appCertificate, 'speak', '0', TOKEN_LIFETIME_SECONDS, TOKEN_LIFETIME_SECONDS),
  });
}

/** The running session on this channel: the in-memory registry, else the v3 session list (other server instance). */
async function findAgent(client: AgoraClient, channel: string): Promise<string | null> {
  const known = getSpeakAgent(channel);
  if (known) return known;
  const page = await client.sessions.list({ channel, status: 'running' });
  const running = page.data.list
    .filter((item) => item.agent_session_id && item.status === 'running')
    .sort((a, b) => (b.start_ts ?? b.create_ts ?? 0) - (a.start_ts ?? a.create_ts ?? 0));
  const agentId = running[0]?.agent_session_id ?? null;
  if (agentId) registerSpeakAgent(channel, agentId, Date.now() + 15 * 60 * 1000);
  return agentId;
}

export async function POST(request: NextRequest) {
  const config = getSpeakToolConfig();
  if (typeof config === 'string') return NextResponse.json({ error: 'Speak tool is not configured' }, { status: 503 });
  const channel = request.nextUrl.searchParams.get('channel') ?? '';
  const lang = request.nextUrl.searchParams.get('lang') ?? '';
  if (!channel || channel.length > 128 || !isPracticeLanguage(lang)) return unauthorized();
  if (!verifySpeakToken(config.secret, channel, lang, bearer(request.headers.get('authorization')))) return unauthorized();

  let body: { text?: unknown; language?: unknown };
  try {
    body = await request.json();
  } catch {
    return toolResult({ ok: false, error: 'Expected JSON { text, language }.' });
  }
  const pack = getPracticeLanguage(lang);
  const checked = validateSpeakText(pack, body.text, body.language);
  if (!checked.ok) return toolResult({ ok: false, error: checked.error });

  const appId = process.env.NEXT_PUBLIC_AGORA_APP_ID;
  const appCertificate = process.env.NEXT_AGORA_APP_CERTIFICATE;
  if (!appId || !appCertificate) return NextResponse.json({ error: 'Agora credentials are not set' }, { status: 503 });
  try {
    const client = agoraClient(appId, appCertificate);
    const agentId = await findAgent(client, channel);
    if (!agentId) return toolResult({ ok: false, error: 'No running coach on this channel; continue in English.' });
    await client.sessions.speak({
      agentSessionId: agentId,
      text: checked.text,
      if_busy: RUNTIME_PROFILE.speakTool.ifBusy,
      interruption: 'inherit',
    });
    recordSpokenLine(channel, agentId, checked.text, pack.id);
    return toolResult({
      ok: true,
      status: 'queued',
      instruction: `It will be spoken in ${pack.name} right after your current reply. Do not repeat it, translate it again or add words after it; end your turn now.`,
    });
  } catch (error) {
    // Message only: SDK errors can carry request details. The text is not logged.
    console.error('Speak tool failed:', error instanceof Error ? error.message : 'unknown error');
    return toolResult({ ok: false, error: 'Speaking failed. Continue in English and try again on a later turn.' });
  }
}

export async function GET(request: NextRequest) {
  const config = getSpeakToolConfig();
  if (typeof config === 'string') return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const channel = request.nextUrl.searchParams.get('channel') ?? '';
  if (!channel || channel.length > 128) return unauthorized();
  if (!verifySpeechReadToken(config.secret, channel, bearer(request.headers.get('authorization')))) return unauthorized();
  const after = Number(request.nextUrl.searchParams.get('after') ?? '0');
  return NextResponse.json({ lines: readSpokenLines(channel, Number.isSafeInteger(after) && after > 0 ? after : 0) }, { headers: noStore });
}
