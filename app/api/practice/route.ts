import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { getWorkspaceSession } from '@/lib/workspace-session';
import { getSandboxDb } from '@/lib/sandbox-db';
import { getLessons, isPracticeLanguage } from '@/lib/lessons';

export async function GET(request: NextRequest) {
  const session = getWorkspaceSession(request);
  try {
    const records = getSandboxDb().prepare('SELECT lesson_id, phrase_id, self_rating, updated_at FROM practice_progress WHERE participant_id = ? ORDER BY updated_at DESC LIMIT 100').all(session.participantId);
    return session.apply(NextResponse.json({ records }));
  } catch {
    return NextResponse.json({ error: 'Practice history is unavailable.' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const session = getWorkspaceSession(request);
  if (!session.hasCookie) return NextResponse.json({ error: 'Open practice history before saving.' }, { status: 401 });
  if (request.headers.get('sec-fetch-site') === 'cross-site') return NextResponse.json({ error: 'Invalid origin.' }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body || body.optIn !== true || !isPracticeLanguage(body.language) || typeof body.lessonId !== 'string' || !Number.isInteger(body.phraseIndex) || !['practice', 'comfortable'].includes(body.selfRating)) {
    return NextResponse.json({ error: 'Choose a phrase, self-rating and opt in to save.' }, { status: 400 });
  }
  if (typeof body.confirmationId !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(body.confirmationId)) {
    return NextResponse.json({ error: 'A practice confirmation ID is required.' }, { status: 400 });
  }
  const lesson = getLessons(body.language).find(item => item.id === body.lessonId);
  if (!lesson || body.phraseIndex < 0 || body.phraseIndex >= lesson.phrases.length) return NextResponse.json({ error: 'Unknown phrase.' }, { status: 400 });
  try {
    const now = new Date().toISOString();
    const db = getSandboxDb();
    const lessonId = body.language + ':' + lesson.id;
    const phraseId = String(body.phraseIndex);
    const change = db.prepare(
      `INSERT INTO practice_progress (
        record_id, participant_id, confirmation_id, lesson_id, phrase_id, self_rating,
        revision, source, sandbox_label, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(participant_id, confirmation_id) DO NOTHING`,
    ).run(randomUUID(), session.participantId, body.confirmationId, lessonId, phraseId,
      body.selfRating, '1', 'sandbox', 'Sandbox — self rating', now, now);
    if (!change.changes) {
      const prior = db.prepare(
        'SELECT lesson_id, phrase_id, self_rating FROM practice_progress WHERE participant_id = ? AND confirmation_id = ?',
      ).get(session.participantId, body.confirmationId);
      if (prior?.lesson_id !== lessonId || prior.phrase_id !== phraseId || prior.self_rating !== body.selfRating) {
        return NextResponse.json({ error: 'This confirmation belongs to a different self-rating.' }, { status: 409 });
      }
    }
    return NextResponse.json({ saved: true, label: 'Saved in this sandbox' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Could not save practice history.' }, { status: 503 });
  }
}
