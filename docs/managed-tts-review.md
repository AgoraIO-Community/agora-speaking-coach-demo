# Managed TTS branch assessment

Branch: `feat/cascading-luna-managed-tts`, based on cascading commit `bbb11b4`.

The current pipeline uses managed ARES with per-selected-language hints, managed GPT-4.1 mini with `max_tokens: 400` and temperature 0.6, then managed MiniMax Speech 2.8 Turbo. The LLM key and custom URL are omitted from its constructor; the SDK encodes the managed model as `openai_gpt_4_1_mini` in the session preset. No reasoning or service-tier parameters are sent. The Cartesia comparison uses Sonic 3.6 with managed credentials. No SDK upgrade or custom TTS request patch is necessary with agora-agents 2.16.1.

## Evidence boundaries

- Intercepted actual SDK start requests verify Luna parameters, managed MiniMax preset, explicit Cartesia credential mode, and absence of TTS keys. Existing API checks verify ARES language hints for all eight languages.
- Live TTS-only probes use managed gpt-4o-mini to isolate synthesis configuration. They never claim to validate Luna, microphone recognition, pronunciation quality, or speak-tool callbacks.
- The prior Luna configuration required NEXT_OPENAI_API_KEY and was not tested live. The current managed GPT-4.1 mini default removes that requirement; the old TTS-only evidence does not establish an end-to-end conversation test for the new model.
- Machine-readable results are in `managed-tts-evidence/`. Accepted start/speak requests alone do not establish that audible audio was delivered.

## SDK and documentation

MiniMax's SDK constructor without a key uses the `minimax_speech_2_8_turbo` session preset; model and credential defaults are provided by the preset. Cartesia accepts `credentialMode: CredentialMode.Managed`, emits `tts.credential_mode: "managed"`, and omits `api_key`. A difference in wire encoding is not itself a bug.

- [Agora managed mode](https://docs.agora.io/en/ai/build/managed-mode)
- [Agora Cartesia Engine integration](https://docs.agora.io/en/ai/models/tts/cartesia)
- [Agora MiniMax Engine integration](https://docs.agora.io/en/ai/models/tts/minimax)
- [Agora managed mode and GPT-4.1 mini](https://docs.agora.io/en/ai/build/managed-mode)
- [OpenAI Fast mode](https://developers.openai.com/api/docs/guides/fast-mode)
- [Cartesia example voice ID](https://www.cartesia.ai/integrations/vercel-ai-sdk)

Agora's separate Platform preview docs still describe Cartesia as BYOK-only. This project uses the Engine API; its managed-mode docs and the installed SDK support managed Cartesia. Do not file an Engine SDK issue based only on that Platform documentation difference.

## Observed live results

Both TTS-only sessions started, accepted `say("Καλημέρα. Γεια σας.")`, and stopped successfully. Retrieved turn records report `end.type: ok`:

| Provider | Model | TTS first byte | Playback duration |
| --- | --- | --- | --- |
| MiniMax managed | speech-2.8-turbo | 293 ms | 3249 ms |
| Cartesia managed | sonic-3.6 | 148 ms | 2076 ms |

These are single synthetic turns, not a latency benchmark. There was no microphone participant, no listening assessment, no ASR accuracy test, and no Luna request. Both sessions were explicitly stopped. No managed-Cartesia SDK issue was reproduced; an issue is not warranted on the evidence collected.

## Local validation

TypeScript, ESLint, template, API contracts, conversation startup, signal/inspection, scenario, curriculum, coaching, game, progress and managed-TTS serialization checks passed. Production webpack build passed under Node 24. No provider keys were committed. The existing cascading and MLLM deployments were not replaced by this experiment.
