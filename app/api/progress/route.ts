import { NextResponse, type NextRequest } from 'next/server';
import { BADGE_IDS } from '@/lib/badges';
import { HISTORY_LIMITS, mergeHistories, parseHistory } from '@/lib/history';
import { LEARNER_COOKIE, learnerCookie, mintLearnerId, readLearnerId } from '@/lib/learner-identity';
import { getProgressStore, type ProgressStore } from '@/lib/progress-store';

// Optional server-saved progress (PROGRESS_STORE=memory|file; default off).
// A mirror of the browser's derived progress per anonymous learner cookie. Not
// a login and not cross-device identity. Store failures are reported in the
// body and never thrown into the session path.
//   GET    → { enabled, history }
//   PUT    { history } → merged { enabled, history }
//   DELETE → { enabled, history: null }
const noStore = { 'Cache-Control': 'no-store' };

function store(): { store: ProgressStore | null; error?: string } {
  try {
    return { store: getProgressStore() };
  } catch (error) {
    return { store: null, error: error instanceof Error ? error.message : 'Progress store misconfigured' };
  }
}

function respond(body: unknown, id: string | null, minted: boolean, status = 200) {
  const response = NextResponse.json(body, { status, headers: noStore });
  if (id && minted) response.cookies.set(learnerCookie(id));
  return response;
}

function identity(request: NextRequest) {
  const existing = readLearnerId(request.cookies.get(LEARNER_COOKIE)?.value);
  return existing ? { id: existing, minted: false } : { id: mintLearnerId(), minted: true };
}

export async function GET(request: NextRequest) {
  const { store: progress, error } = store();
  if (error) return NextResponse.json({ enabled: true, history: null, error }, { headers: noStore });
  if (!progress) return NextResponse.json({ enabled: false }, { headers: noStore });
  const { id, minted } = identity(request);
  try {
    const history = minted ? null : await progress.get(id);
    return respond({ enabled: true, history }, id, minted);
  } catch {
    return respond({ enabled: true, history: null, error: 'Saved progress is unavailable right now.' }, id, minted);
  }
}

export async function PUT(request: NextRequest) {
  const { store: progress, error } = store();
  if (error) return NextResponse.json({ enabled: true, history: null, error }, { headers: noStore });
  if (!progress) return NextResponse.json({ enabled: false }, { status: 404, headers: noStore });
  const raw = await request.text();
  if (raw.length > HISTORY_LIMITS.maxBytes) return NextResponse.json({ error: 'history is too large' }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'Request body must be JSON' }, { status: 400 });
  }
  const parsed = parseHistory((body as { history?: unknown } | null)?.history, 'strict', BADGE_IDS);
  if (!parsed.ok) return NextResponse.json({ error: `Invalid history: ${parsed.error}` }, { status: 400 });
  const { id, minted } = identity(request);
  try {
    const stored = minted ? null : await progress.get(id);
    const previous = stored ? parseHistory(stored, 'lenient', BADGE_IDS) : null;
    const merged = previous?.ok ? mergeHistories(previous.history, parsed.history) : parsed.history;
    await progress.put(id, merged);
    return respond({ enabled: true, history: merged }, id, minted);
  } catch {
    return respond({ enabled: true, history: null, error: 'Saved progress could not be written; your browser copy is kept.' }, id, minted);
  }
}

export async function DELETE(request: NextRequest) {
  const { store: progress, error } = store();
  if (error) return NextResponse.json({ enabled: true, history: null, error }, { headers: noStore });
  if (!progress) return NextResponse.json({ enabled: false }, { status: 404, headers: noStore });
  const id = readLearnerId(request.cookies.get(LEARNER_COOKIE)?.value);
  try {
    if (id) await progress.delete(id);
    return NextResponse.json({ enabled: true, history: null }, { headers: noStore });
  } catch {
    return NextResponse.json({ enabled: true, history: null, error: 'Saved progress could not be cleared.' }, { headers: noStore });
  }
}
