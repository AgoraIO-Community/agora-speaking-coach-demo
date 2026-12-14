import { NextResponse } from 'next/server';
import { getLesson, getPracticeLanguage, isLessonId, isLevelId, isPracticeLanguage } from '@/lib/lessons';
import { RUNTIME_PROFILE } from '@/lib/runtime-profile';
import {
  JUDGE_RESPONSE_SCHEMA, buildJudgeInstruction, formatJudgeTurns, groundJudged, prepareJudgeInput, type JudgeTasksResponse,
} from '@/lib/task-judge';

import { FeedbackHttpError, requestStructuredFeedback } from '@/lib/openai-text';
const unavailable = (reason?: string) => NextResponse.json({ available: false, ...(reason && { reason }) } satisfies JudgeTasksResponse);

// Optional model-judged tasks: off unless NEXT_TASK_JUDGE=1. Uses the recap's
// OpenAI text model. Off, misconfigured or failing → 200 { available: false };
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

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return unavailable('OPENAI_API_KEY is missing.');
  const model = process.env.OPENAI_RECAP_MODEL || RUNTIME_PROFILE.recap.model;
  const lesson = getLesson({ language, level, lessonId });
  try {
    const candidate = await requestStructuredFeedback({
      apiKey, model, name: 'judge_tasks',
      instruction: buildJudgeInstruction(getPracticeLanguage(language).name, lesson, input.openTasks),
      transcript: formatJudgeTurns(input.turns), schema: JUDGE_RESPONSE_SCHEMA,
      timeoutMs: 10000,
    });
    return NextResponse.json({ available: true, judged: groundJudged(candidate, input.turns, input.openTasks) } satisfies JudgeTasksResponse);
  } catch (error) {
    if (error instanceof FeedbackHttpError) return unavailable(`The task judge request failed (HTTP ${error.status}).`);
    return unavailable('The task judge could not be reached or returned no usable result.');
  }
}
