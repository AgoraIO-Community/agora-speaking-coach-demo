import { NextResponse } from 'next/server';
import { PRACTICE_LANGUAGES, getPracticeLanguage, isPracticeLanguage } from '@/lib/lessons';
import { RUNTIME_PROFILE } from '@/lib/runtime-profile';
import {
  NOT_ENOUGH_EVIDENCE, RECAP_RESPONSE_SCHEMA, buildRecapInstruction, formatTranscript,
  groundRecap, learnerTurns, prepareTranscript, type RecapResult,
} from '@/lib/recap';
import type { RecapRequest } from '@/types/conversation';

import { FeedbackHttpError, requestStructuredFeedback } from '@/lib/openai-text';

function unavailable(reason: string) {
  return NextResponse.json({ available: false, reason } satisfies RecapResult);
}

// Written recap grounded in real learner turns. The browser always has its own
// deterministic recap (lessons covered, practiced expressions, next lesson); this
// route only adds a strength and quoted improvements. Any model or network
// failure returns 200 `{ available: false, reason }` so the page still renders.
export async function POST(request: Request) {
  let body: Partial<RecapRequest>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be JSON' }, { status: 400 });
  }
  if (!isPracticeLanguage(body.practice_language)) {
    return NextResponse.json({
      error: `Unsupported practice_language: ${JSON.stringify(body.practice_language ?? null)}. Supported: ${PRACTICE_LANGUAGES.map(({ id }) => id).join(', ')}`,
    }, { status: 400 });
  }
  if (!Array.isArray(body.transcript)) {
    return NextResponse.json({ error: 'transcript must be an array of { role, text }' }, { status: 400 });
  }

  const turns = prepareTranscript(body.transcript);
  const learner = learnerTurns(turns);
  // No learner turns: say so without calling any model.
  if (learner.length === 0) return NextResponse.json(NOT_ENOUGH_EVIDENCE);

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return unavailable('The written recap is not configured on this server (OPENAI_API_KEY is missing).');
  const model = process.env.OPENAI_RECAP_MODEL || RUNTIME_PROFILE.recap.model;

  try {
    const candidate = await requestStructuredFeedback({
      apiKey, model, name: 'recap',
      instruction: buildRecapInstruction(getPracticeLanguage(body.practice_language).name),
      transcript: formatTranscript(turns), schema: RECAP_RESPONSE_SCHEMA,
      timeoutMs: 20000,
    });
    return NextResponse.json(groundRecap(candidate, learner));
  } catch (error) {
    console.error('Recap model request error:', error instanceof Error ? error.name : 'unknown');
    if (error instanceof FeedbackHttpError) return unavailable(`The recap model request failed (HTTP ${error.status}).`);
    return unavailable('The recap model could not be reached or returned no usable result.');
  }
}
