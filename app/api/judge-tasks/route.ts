import { NextResponse } from 'next/server';
import { getLesson, getPracticeLanguage, isLessonId, isLevelId, isPracticeLanguage } from '@/lib/lessons';
import { RUNTIME_PROFILE } from '@/lib/runtime-profile';
import {
  JUDGE_RESPONSE_SCHEMA, buildJudgeInstruction, formatJudgeTurns, groundJudged, prepareJudgeInput, type JudgeTasksResponse,
} from '@/lib/task-judge';

const GEMINI_API = 'https://generativelanguage.googleapis.com/v1beta/models';
const unavailable = (reason?: string) => NextResponse.json({ available: false, ...(reason && { reason }) } satisfies JudgeTasksResponse);

// Optional model-judged tasks: off unless NEXT_TASK_JUDGE=1. Uses the recap's
// Gemini text model. Off, misconfigured or failing → 200 { available: false };
// the deterministic card stars are unaffected either way.
export async function POST(request: Request) {
  if (process.env.NEXT_TASK_JUDGE?.trim() !== '1') return unavailable();
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be JSON' }, { status: 400 });
  }
  const { practice_language: language, level, lesson_id: lessonId } = body;
  if (!isPracticeLanguage(language) || !isLevelId(level) || !isLessonId(lessonId)) {
    return NextResponse.json({ error: 'practice_language, level and lesson_id must name a lesson' }, { status: 400 });
  }
  const input = prepareJudgeInput(body.turns, body.open_tasks);
  if (!input) return NextResponse.json({ error: 'turns must be [{ id, text }] and open_tasks a list of 0, 1, 2' }, { status: 400 });
  if (input.turns.length === 0 || input.openTasks.length === 0) return NextResponse.json({ available: true, judged: [] } satisfies JudgeTasksResponse);

  const apiKey = process.env.NEXT_GEMINI_API_KEY;
  if (!apiKey) return unavailable('NEXT_GEMINI_API_KEY is missing.');
  const model = process.env.NEXT_GEMINI_RECAP_MODEL || RUNTIME_PROFILE.recap.model;
  const lesson = getLesson({ language, level, lessonId });
  try {
    const response = await fetch(`${GEMINI_API}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: buildJudgeInstruction(getPracticeLanguage(language).name, lesson, input.openTasks) }] },
        contents: [{ role: 'user', parts: [{ text: formatJudgeTurns(input.turns) }] }],
        generationConfig: { temperature: 0, responseMimeType: 'application/json', responseJsonSchema: JUDGE_RESPONSE_SCHEMA },
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return unavailable(`The task judge request failed (HTTP ${response.status}).`);
    const data = await response.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = data.candidates?.[0]?.content?.parts?.map(({ text: part }) => part ?? '').join('') ?? '';
    return NextResponse.json({ available: true, judged: groundJudged(JSON.parse(text), input.turns, input.openTasks) } satisfies JudgeTasksResponse);
  } catch {
    return unavailable('The task judge could not be reached.');
  }
}
