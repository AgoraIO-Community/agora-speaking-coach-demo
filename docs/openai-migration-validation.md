# OpenAI realtime migration validation — December 14, 2026

This updates the palette branch without replacing its layout or curriculum. Voice uses Agora's `OpenAIRealtime` MLLM adapter: `vendor=openai`, `gpt-realtime-2.1`, `coral`, audio input and text/audio output. Input captions use `gpt-4o-mini-transcribe` without a forced language. The written recap and optional task judge use separate OpenAI Responses requests with `gpt-6.1-terra`, strict JSON schema, `reasoning.effort=none` and `store=false`. No cascading voice stages or database were added.

Set server-only `OPENAI_API_KEY` in `.env.local`. Optional `OPENAI_REALTIME_MODEL` and `OPENAI_RECAP_MODEL` override defaults; recap overrides must support Responses structured output and `reasoning.effort=none`. The old provider key and tuning variables are not read. Existing Agora credentials remain unchanged. The current realtime model is supported by OpenAI and accepted as a string by the installed adapter, but Agora's documentation still illustrates the previous model. Live interoperability remains unverified.

## Completed checks

- Node 24: all non-build stages of `pnpm run verify` passed (doctor, template, lint, typecheck, API contracts, conversation startup, signal states, inspector, scenario, curriculum, coaching/recap, game and progress/task judge).
- SDK tests intercept transport and verify lesson prompts, MLLM provider/model, input captions, modalities, absent cascading stages, RTM, scoped requester and token lifetime. Invalid starts do not create an agent.
- Recap tests cover strict request shape, server-only authorization, model override, no request without learner turns, verbatim grounding, malformed output, refusal, incomplete response, rate limits and network failures. Optional task judge preserves its grounding and default-off behavior.
- `next build --webpack` passed. The default Turbopack build was blocked by the local environment (`EPERM` creating/binding a build-worker process), including an escalated attempt. This is not a claim that the full default `verify` command completed.
- Agent-browser inspected the landing page and a temporary synthetic ended-state fixture at 1440×900 and 390×844, light and dark. The fixture was removed. No real learner or API data was used.
- Recap actions and inherited yellow labels now use theme tokens. Measured light-theme label/button colors have contrast 6.67:1 on `#fcf9f8`, and 6.14:1 on `#f1f0f0`. The mobile axe WCAG AA audit reported zero violations, with one incomplete contrast rule caused by overlapping decorative elements; manual inspection and computed colors supplement it. This is not a full accessibility certification.

## Still required before live release

No OpenAI key was configured during these checks. Verify an actual session start, greeting, English/target-language switching, learner and agent captions, interruptions, lesson restart, scene round, end-session recap and optional task judge. Check all supported languages rather than extrapolating from one. Optional coach tools remain off and live-unverified. No Docker build or deployment was performed.

OpenAI retires `gpt-realtime` January 20, 2027, so this change uses its current replacement. The caption model `gpt-4o-mini-transcribe` retires February 26, 2027; validate an Agora-compatible replacement before then. References: [Agora MLLM configuration](https://docs.agora.io/en/ai/models/mllm/openai), [model lifecycle](https://developers.openai.com/api/docs/deprecations), [Responses structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs), [Terra configuration](https://developers.openai.com/api/docs/models/gpt-6.1-terra).
