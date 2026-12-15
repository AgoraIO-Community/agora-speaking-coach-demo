// Server-only: builds the coach's text model from the provider registry in
// lib/runtime-profile.ts. One place maps a provider id to its agora-agents
// vendor class, endpoint, default model and key. All four use Agora's own LLM
// integrations; the speak tool is passed the same way to each (`llm.tools`,
// executed by Agora as an inline REST tool), so only the model changes between
// evaluation runs.
import { Anthropic, Gemini, OpenAI, type LlmTool } from 'agora-agents';
import {
  DEFAULT_LLM_PROVIDER, LLM_PROVIDERS, LLM_PROVIDER_IDS, RUNTIME_PROFILE, isLlmProviderId, type LlmProviderId,
} from './runtime-profile';

export interface LlmSelection {
  provider: LlmProviderId;
  model: string;
  apiKey: string;
}

/**
 * Reads NEXT_LLM_PROVIDER (default openai), NEXT_LLM_MODEL (optional override)
 * and the selected provider's key. The default GPT-4.1 mini uses managed credentials
 * and ignores NEXT_OPENAI_API_KEY. Other model/provider overrides require BYOK.
 * Returns an error message naming the variable
 * when the provider is unknown or its key is missing. Key values are never logged.
 */
export function resolveLlmSelection(env: Readonly<Record<string, string | undefined>> = process.env): LlmSelection | string {
  const raw = env.NEXT_LLM_PROVIDER?.trim().toLowerCase() || DEFAULT_LLM_PROVIDER;
  if (!isLlmProviderId(raw)) return `Unsupported NEXT_LLM_PROVIDER: ${JSON.stringify(raw)}. Supported: ${LLM_PROVIDER_IDS.join(', ')}`;
  const entry = LLM_PROVIDERS[raw];
  const model = env.NEXT_LLM_MODEL?.trim() || entry.model;
  // Always use Agora-managed credentials for the default, even if a stale BYOK key exists.
  if (raw === 'openai' && model === LLM_PROVIDERS.openai.model) return { provider: raw, model, apiKey: '' };
  const apiKey = env[entry.envKey]?.trim();
  if (!apiKey) return `Missing required environment variable: ${entry.envKey} (API key for the selected coach model provider "${raw}", ${entry.label})`;
  return { provider: raw, model, apiKey };
}

export interface LlmBuildOptions {
  systemPrompt: string;
  greeting: string;
  failureMessage: string;
  tools: LlmTool[];
}

/**
 * `llm.system_messages` in the selected style's message format. Agora's Gemini
 * page: `style: "gemini"` takes Gemini Content objects (`parts`, role `user`);
 * a `{ role: 'system', content }` entry reaches Google as `contents[0]` and is
 * rejected with HTTP 400 (`Unknown name "content"`), checked against the
 * Gemini API in November 2026. The other styles use the chat `content` form.
 */
export function systemMessagesFor(provider: LlmProviderId, systemPrompt: string): Record<string, unknown>[] {
  return provider === 'gemini'
    ? [{ role: 'user', parts: [{ text: systemPrompt }] }]
    : [{ role: 'system', content: systemPrompt }];
}

/** The prompt text inside either `system_messages` form (tests and diagnostics). */
export function systemPromptText(messages: unknown): string | undefined {
  const first = Array.isArray(messages) ? (messages[0] as { content?: unknown; parts?: { text?: unknown }[] } | undefined) : undefined;
  if (typeof first?.content === 'string') return first.content;
  if (Array.isArray(first?.parts)) return first.parts.map((part) => (typeof part?.text === 'string' ? part.text : '')).join('');
  return undefined;
}

/** The vendor instance for `Agent.withLlm()`, carrying the system prompt, greeting and tools. */
export function buildLlm({ provider, model, apiKey }: LlmSelection, { systemPrompt, greeting, failureMessage, tools }: LlmBuildOptions) {
  const { maxTokens, temperature, maxHistory } = RUNTIME_PROFILE.llm;
  const shared = { systemMessages: systemMessagesFor(provider, systemPrompt), greetingMessage: greeting, failureMessage, maxHistory, tools };
  const common = { ...shared, temperature };
  switch (provider) {
    case 'gemini':
      // Key goes in the official streamGenerateContent URL (built by the SDK).
      // params carries only `model`, as on Agora's Gemini page. No output cap:
      // Gemini counts thinking tokens against maxOutputTokens, and at 400 a
      // coach turn spent ~380 on thinking and stopped (MAX_TOKENS) before the
      // reply or the speak call. No temperature: Agora does not document how
      // Gemini params map, and Google rejects a top-level `temperature`.
      return new Gemini({ ...shared, apiKey, model });
    case 'openai':
      if (model === LLM_PROVIDERS.openai.model && !apiKey) {
        // Omitting apiKey and url selects the SDK's Agora-managed preset.
        return new OpenAI({ ...common, model: LLM_PROVIDERS.openai.model, maxTokens });
      }
      return new OpenAI({ ...common, apiKey, model, url: LLM_PROVIDERS.openai.url, maxTokens });
    case 'anthropic':
      return new Anthropic({
        ...common, apiKey, model, url: LLM_PROVIDERS.anthropic.url, maxTokens,
        headers: { 'anthropic-version': '2023-06-01' },
      });
    case 'xai':
      // Agora's xAI page: OpenAI-compatible chat completions with vendor "xai".
      return new OpenAI({ ...common, apiKey, model, url: LLM_PROVIDERS.xai.url, maxTokens, vendor: 'xai' });
  }
}
