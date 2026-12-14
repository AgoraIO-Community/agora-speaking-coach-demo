# GPT-Live migration validation — December 14, 2026

This updates the existing palette branch with OpenAI's full-duplex GPT-Live model. The voice configuration is Agora `OpenAIGPTLive`, `vendor=openai_gpt_live`, `gpt-live-1.1`, `marin`, WebSocket `/v1/live/sessions`, vendor `params.prompt`, audio input and text/audio output. No cascading ASR, input-transcription option or turn-detection settings are sent. The separate recap and optional task judge remain OpenAI Responses (`gpt-6.1-terra`, strict schema, `store:false`, `reasoning.effort=none`).

Set server-only `OPENAI_API_KEY`; optional `OPENAI_GPT_LIVE_MODEL` and `OPENAI_RECAP_MODEL` override defaults. The template has no previous-provider keys. The legacy inline HTTP progress tool is not attached, even with its old flags; GPT-Live requires an MCP adapter and this recipe has none. `enable_tools` and `tool_enabled` are false, and invite returns no progress token.

Only actual RTM transcript events drive cards, stars, task judgments and personal recap. The UI warns that live text may be unavailable in this preview. Without learner turns, no personal recap request is made and no transcript-derived progress is invented. Native GPT-Live transcription capabilities do not establish that Agora forwards learner events; that needs live acceptance.

## Completed checks

- Node 24: all non-build stages of `pnpm run verify` passed (doctor, template, lint, typecheck, API contracts, conversation startup, signal states, inspector, scenario, curriculum, coaching/recap, game and progress/task judge).
- SDK tests intercept transport and verify lesson prompts, MLLM provider/model, absence of unsupported transcription settings, modalities, absent cascading stages, RTM, scoped requester and token lifetime. Invalid starts do not create an agent.
- Recap tests cover strict request shape, server-only authorization, model override, no request without learner turns, verbatim grounding, malformed output, refusal, incomplete response, rate limits and network failures. Optional task judge preserves its grounding and default-off behavior.
- `next build --webpack` passed. The default Turbopack build was blocked by the local environment (`EPERM` creating/binding a build-worker process), including an escalated attempt. This is not a claim that the full default `verify` command completed.
- Agent-browser inspected the landing page and a temporary synthetic ended-state fixture at 1440×900 and 390×844, light and dark. The fixture was removed. No real learner or API data was used.
- Recap actions and inherited yellow labels now use theme tokens. Measured light-theme label/button colors have contrast 6.67:1 on `#fcf9f8`, and 6.14:1 on `#f1f0f0`. The mobile axe WCAG AA audit reported zero violations, with one incomplete contrast rule caused by overlapping decorative elements; manual inspection and computed colors supplement it. This is not a full accessibility certification.

## Live control-plane check

With the replacement OpenAI key loaded into a fresh local production server, the app successfully submitted a `gpt-live-1.1` invite (HTTP 200, RUNNING), then stopped it in a finally block (HTTP 200, success, first attempt). No browser microphone was published. A synthetic learner transcript sent to `/api/recap` returned HTTP 200 with `available:true`, proving an actual OpenAI Responses request and grounded structured feedback through the app. This supersedes the earlier invalid-key blocker. No secret values were logged or committed, and the local server was stopped after testing.

Agora accepting agent creation does not establish GPT-Live provider connection or working audio. Responses authentication succeeded, but voice and transcript delivery remain separate acceptance checks.

## Still required before live release

Validate in an actual browser voice session: audible greeting, English/target-language switching, actual learner and agent RTM text, interruption/full-duplex behavior, lesson restart, scene round, real-turn recap and optional task judge. Check every supported language. If learner text is unavailable through Agora, transcript-driven progress remains unavailable; do not silently add ASR or fabricate evidence. No Docker build or deployment was performed.

Agora documents `OpenAIGPTLive` and a model override but illustrates `gpt-live-1`; OpenAI documents current `gpt-live-1.1`. The newer model's actual audio interoperability is unverified. Sources: [Agora GPT-Live](https://docs.agora.io/en/ai/models/mllm/openai-gpt-live), [GPT-Live-1.1](https://developers.openai.com/api/docs/models/gpt-live-1.1), [structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs), [Terra configuration](https://developers.openai.com/api/docs/models/gpt-6.1-terra).
