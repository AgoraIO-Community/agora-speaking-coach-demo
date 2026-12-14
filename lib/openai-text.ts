/** Only locally constructed status information; never includes provider bodies. */
export class FeedbackHttpError extends Error {
  constructor(public readonly status: number) {
    super(`Feedback HTTP ${status}`);
    this.name = 'FeedbackHttpError';
  }
}

/** Server-side Responses API request for transcript-grounded text feedback. */
export async function requestStructuredFeedback(options: {
  apiKey: string;
  model: string;
  name: string;
  instruction: string;
  transcript: string;
  schema: Record<string, unknown>;
  timeoutMs: number;
}): Promise<unknown> {
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${options.apiKey}` },
    body: JSON.stringify({
      model: options.model,
      store: false,
      reasoning: { effort: 'none' },
      input: [
        { role: 'system', content: options.instruction },
        { role: 'user', content: options.transcript },
      ],
      text: { format: { type: 'json_schema', name: options.name, strict: true, schema: options.schema } },
    }),
    signal: AbortSignal.timeout(options.timeoutMs),
  });
  if (!response.ok) throw new FeedbackHttpError(response.status);
  const data = await response.json() as {
    status?: string;
    output?: { type?: string; content?: { type?: string; text?: string }[] }[];
  };
  if (data.status !== 'completed') throw new Error('Feedback incomplete');
  const content = data.output?.filter(item => item.type === 'message').flatMap(item => item.content ?? []) ?? [];
  if (content.some(item => item.type === 'refusal')) throw new Error('Feedback refused');
  const text = content.filter(item => item.type === 'output_text').map(item => item.text ?? '').join('');
  return JSON.parse(text);
}
