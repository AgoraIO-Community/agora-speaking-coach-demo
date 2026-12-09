# Agora Multilingual Speaking Coach Demo

## Managed TTS experiment

This branch defaults to Agora ARES (English plus the selected language), OpenAI `gpt-6-luna` with `reasoning_effort: "none"` and `service_tier: "fast"`, and Agora-managed MiniMax `speech-2.8-turbo`. Set server-only `NEXT_OPENAI_API_KEY`; no MiniMax key is needed. Set `NEXT_PUBLIC_TTS_PROVIDER=cartesia` before building to compare Agora-managed Cartesia `sonic-3.6`, without a Cartesia key. Leave it unset or use `minimax` for MiniMax. The standalone recap still uses `NEXT_GEMINI_API_KEY`. Neither TTS path forces an English language code; multilingual audio quality must be evaluated separately.

Run `pnpm run verify:managed` for intercepted SDK serialization checks. `node --env-file=<private-env-file> --import tsx scripts/smoke-managed-tts.ts minimax --live` creates a short billed, isolated TTS-only session, then stops it; replace minimax with cartesia for comparison. It uses managed gpt-4o-mini only to isolate TTS, not as a fallback for the coach. See [test evidence](docs/managed-tts-review.md) for what was actually verified. The implementation and this section supersede older Gemini-TTS setup notes below.


## 1. Overview

A curriculum-driven speaking coach for English-speaking learners. Choose one of eight languages (Spanish, French, Greek, Portuguese, Japanese, Korean, Mandarin, Hindi), a Beginner lesson and practice out loud. The coach teaches toward the lesson objective, corrects what you actually said and the page ends with a written recap. English guidance is the default; target-language-only practice happens only on an explicit request for immersion.

Feedback is based on recognized text, not acoustic analysis. There is no pronunciation, accent or fluency scoring, and no CEFR, JLPT, TOPIK or other level is assigned. Frameworks organize lessons; they never rate the learner. Role-play is fictional. Only derived progress facts (stars, scene medals, collected cards, practice days, badges) are saved in the browser; no accounts or database. The only always-on tool, `speak`, voices practice-language text.

## 2. Try the Demo

Use [local setup](https://github.com/AgoraIO-Community/agora-speaking-coach-demo/blob/main/README.md#run-it). Choose a language, level and lesson, select `Start practice`, allow microphone access, and try the lesson tasks (each lights a star; three stars unlock **Play the scene**), for example Greek, "Order food and a drink politely". Switch lesson on screen if you like, then end the session to see the recap. Each session ends after ten minutes. A full end-to-end live session of this cascading pipeline has not been completed yet; an earlier live session exposed a coach-model request bug that has since been fixed; see the verification status in the README. The step-by-step script is in [docs/demo-walkthrough.md](docs/demo-walkthrough.md).

## 3. Architecture & Tech Stack

Next.js, React, TypeScript, Agora Conversational AI, the `agora-agents` SDK, RTC and RTM. The audio pipeline is a cascade through Agora: Agora ARES recognition limited to English and the practice language, a coach text model (Gemini by default; OpenAI, Anthropic or xAI selectable with `NEXT_LLM_PROVIDER`) and Gemini TTS. Practice-language words never go in the English reply: the model calls a `speak` tool, Agora runs it against this app's `/api/coach-speak`, and the route asks Agora's agent speak endpoint to say the validated native-script text after the reply. The browser voice lifecycle is unchanged from earlier versions. Next.js signs tokens, starts and stops the managed agent, runs the speak tool, serves spoken lines to the transcript and makes one Gemini text request for the written recap. The curriculum is TypeScript data in `lib/curriculum/`.

## 4. Prerequisites & Configuration

Use Node.js 24, pnpm 9.15.9, an Agora project with Conversational AI enabled, a Google AI Studio API key and a public URL for the app (a deployment, or a tunnel such as ngrok locally). Create `.env.local` from `env.local.example` only when absent. Set public `NEXT_PUBLIC_AGORA_APP_ID` at build and runtime, `NEXT_PUBLIC_BASE_URL` (Agora calls `<url>/api/coach-speak`), and server-only `NEXT_AGORA_APP_CERTIFICATE` and `NEXT_GEMINI_API_KEY` (one key for Gemini TTS, the default coach model and the recap). Optional: `NEXT_LLM_PROVIDER` (`gemini`, `openai`, `anthropic`, `xai`) with that provider's key (`NEXT_OPENAI_API_KEY`, `NEXT_ANTHROPIC_API_KEY`, `NEXT_XAI_API_KEY`), `NEXT_LLM_MODEL`, `NEXT_TOOL_TOKEN_SECRET` and `NEXT_GEMINI_RECAP_MODEL`; the other optional switches are listed in the README. The voice is set in code, not the environment. Never expose the certificate or a provider key in browser code.

## 5. Quick Start

```bash
pnpm install --frozen-lockfile
pnpm run doctor
pnpm run dev
```

Open http://localhost:3000. Preserve existing credentials. The npm creator remains `npx agora-speaking-coach-demo@latest my-app`; a published version can differ from this local source. With the Agora CLI: `agora init my-app --recipe agora-speaking-coach-demo --project <project-id>`, then add `NEXT_GEMINI_API_KEY` and `NEXT_PUBLIC_BASE_URL` to `.env.local`.

## 6. How It Works

The start action fetches a combined RTC/RTM token and invites the agent with `requester_id`, `channel_name` and the lesson selection. `lib/agent-config.ts` builds instructions from the selected lesson only, plus a one-line summary of the previous and next lesson. The coach follows the lesson on screen; changing lesson on screen stops the agent and starts a new one on the same channel. Card marks ("Coach said it", "You said it"), task stars and the lesson summary are computed from the recognized transcript by `lib/progress.ts` and `lib/game.ts`. The strength and up to two improvements in the recap come from `POST /api/recap`; an improvement is kept only if its quote is a verbatim substring of a real learner turn. One coach turn: English reply first, then one `speak` call with native-script text; `/api/coach-speak` checks a token bound to the channel and language, the language, a 160-character cap and (for non-Latin packs) the script, then calls Agora's speak endpoint with `APPEND`. Spoken lines are merged into the transcript as coach turns when Agora's own transcript does not already show them, so "Coach said it" marks still work. The transcript and recap do not persist beyond the page; only derived progress facts are saved in the browser.

## 7. Customize for Your Business

Add a language with one pack file in `lib/curriculum/` and one line in `lib/lessons.ts`; no component or route changes. Edit the shared lesson skeleton in `lib/curriculum/skeleton.ts`, the coach's instructions in `lib/agent-config.ts`, public copy in `lib/presentation.ts`, and usage answers in `components/ScenarioFaq.tsx`. `lib/runtime-profile.ts` owns the LLM provider registry, TTS model, voice and speak limits; `lib/speak-tool.ts` owns the speak tool contract; `app/api/invite-agent/route.ts` owns the cascading pipeline and turn-detection settings. Existing repository, npm package and Recipe identifiers stay stable. Curriculum sources and the items flagged for native-speaker review are in [docs/curriculum-sources.md](docs/curriculum-sources.md).

## 8. Deployment & Validation

Follow [deployment instructions](https://github.com/AgoraIO-Community/agora-speaking-coach-demo/blob/main/README.md#deployment). Run `pnpm run verify`; Docker checks use `pnpm run verify:docker` separately. Inspect desktop and mobile pages, the non-Latin scripts, FAQ, and inline startup failure and retry. The automated and mocked checks do not contact Agora or any model provider and do not establish real model behavior, speak tool reliability, the speech order of `APPEND`, how Gemini TTS sounds in each language, ARES recognition of learners, transcript events for speak broadcasts, interruption, the same-channel restart on lesson change, response timing or hosted connectivity. All lesson content was authored without native-speaker review. Live acceptance is separate. No publication or deployment is performed by this source update.


Language picker: `DISPLAY_LANGUAGE_IDS` in `lib/lessons.ts` controls visible languages and order independently of the full `PRACTICE_LANGUAGES` registry. Visible order: Spanish, French, Greek, Portuguese, Japanese, Korean, Mandarin, Hindi. German remains registered with its original lessons and saved-progress support. Mandarin includes four original beginner lessons in simplified characters with tone-marked Hanyu Pinyin; native-speaker review and live recognition/pronunciation acceptance remain pending.


Browse the horizontal lesson journey and preview in one panel. Arrows and numbered steps change the selected lesson. Completion comes from saved three-star progress; exploring future lessons keeps the route dotted and does not mark lessons complete.
