import { NextResponse, type NextRequest } from 'next/server';
import {
  bearer, getCoachToolsConfig, readSessionProgress, updateSessionProgress, verifySessionToken,
} from '@/lib/coach-tools';

// EXPERIMENTAL and UNVERIFIED (see lib/coach-tools.ts). Off unless
// NEXT_COACH_TOOLS=1 and NEXT_PUBLIC_BASE_URL are set; then every method is 404.
// - PUT from the browser: { channel, tasks: [bool, bool, bool], said: number[] },
//   with the `progress_token` the invite route returned for that channel.
// - GET/POST from Agora's tool call: ?channel=..., with the per-session tool token.
const notFound = () => NextResponse.json({ error: 'Not found' }, { status: 404 });
const unauthorized = () => NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
const noStore = { 'Cache-Control': 'no-store' };

export async function PUT(request: NextRequest) {
  const config = getCoachToolsConfig();
  if (!config) return notFound();
  let body: { channel?: unknown; tasks?: unknown; said?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be JSON' }, { status: 400 });
  }
  const { channel, tasks, said } = body;
  if (typeof channel !== 'string' || !channel || channel.length > 128
    || !Array.isArray(tasks) || tasks.length !== 3 || !tasks.every((done) => typeof done === 'boolean')
    || !Array.isArray(said) || said.length > 6 || !said.every((index) => Number.isInteger(index))) {
    return NextResponse.json({ error: 'Expected { channel, tasks: [bool, bool, bool], said: number[] (≤ 6) }' }, { status: 400 });
  }
  if (!verifySessionToken(config.secret, 'browser', channel, bearer(request.headers.get('authorization')))) return unauthorized();
  if (!updateSessionProgress(channel, tasks, said)) return notFound();
  return NextResponse.json({ ok: true }, { headers: noStore });
}

async function toolRead(request: NextRequest) {
  const config = getCoachToolsConfig();
  if (!config) return notFound();
  const channel = request.nextUrl.searchParams.get('channel') ?? '';
  if (!verifySessionToken(config.secret, 'tool', channel, bearer(request.headers.get('authorization')))) return unauthorized();
  const progress = readSessionProgress(channel);
  // The model reads this; unknown or expired sessions say so instead of failing the call.
  return NextResponse.json(progress ?? { tasks_done: [false, false, false], all_tasks_done: false, expressions_said: [], note: 'No progress reported yet.' }, { headers: noStore });
}

export const GET = toolRead;
export const POST = toolRead;
