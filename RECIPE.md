# Agora Multilingual Speaking Coach Demo

## 1. Overview

A curriculum-driven speaking coach for English-speaking learners. Choose one of eight languages (Spanish, French, German, Portuguese, Japanese, Korean, Greek, Hindi), a Beginner lesson and practice out loud. The coach teaches toward the lesson objective, corrects what you actually said and the page ends with a written recap. English guidance is the default; target-language-only practice happens only on an explicit request for immersion.

Feedback is based on recognized text, not acoustic analysis. There is no pronunciation, accent or fluency scoring, and no CEFR, JLPT, TOPIK or other level is assigned. Frameworks organize lessons; they never rate the learner. Role-play is fictional. Only derived progress facts (stars, scene medals, collected cards, practice days, badges) are saved in the browser; no accounts or database, and no tools by default.

## 2. Try the Demo

Use [local setup](https://github.com/AgoraIO-Community/agora-speaking-coach-demo/blob/main/README.md#run-it). Choose a language, level and lesson, select `Start practice`, allow microphone access, and try the lesson tasks (each lights a star; three stars unlock **Play the scene**), for example Greek, "Order food and a drink politely". Switch lesson on screen if you like, then end the session to see the recap. Each session ends after ten minutes. The OpenAI migration still needs live validation of voice, captions, interruption and recap; see the verification status in the README. The step-by-step script is in [docs/demo-walkthrough.md](docs/demo-walkthrough.md).

Selecting a lesson updates the read-only “Inside this lesson” panel, whose expression pages have Previous/Next controls. Saved progress opens only on explicit action. The desktop setup fits the available viewport; mobile stacks its sections for readability. The header offers dark and light appearances with a browser-saved preference. A single live transcript below the coach replaces duplicate captions and the Conversation sidebar; transcript history remains available without a hide control. The existing Agora “a” mascot reacts to session state and earned celebrations, with reduced-motion support.

## 3. Architecture & Tech Stack

Next.js, React, TypeScript, Agora Conversational AI, the `agora-agents` SDK, RTC and RTM. The audio pipeline is OpenAI GPT-Live speech-to-speech (MLLM) through Agora; there is no separate speech-to-text, LLM or text-to-speech stage. The browser voice lifecycle is unchanged from earlier versions. Next.js signs tokens, starts and stops the managed agent, and makes one OpenAI text request for the written recap. The curriculum is TypeScript data in `lib/curriculum/`.

## 4. Prerequisites & Configuration

Use Node.js 24, pnpm 9.15.9, an Agora project with Conversational AI enabled and an OpenAI API key. Create `.env.local` from `env.local.example` only when absent. Set public `NEXT_PUBLIC_AGORA_APP_ID` at build and runtime, and server-only `NEXT_AGORA_APP_CERTIFICATE` and `OPENAI_API_KEY`. Optional `OPENAI_GPT_LIVE_MODEL` and `OPENAI_RECAP_MODEL` override the default models; the other optional switches are listed in the README. No tool callback URL is needed; the legacy HTTP progress tool is not attached to GPT-Live. Never expose the certificate or the OpenAI key in browser code.

## 5. Quick Start

```bash
pnpm install --frozen-lockfile
pnpm run doctor
pnpm run dev
```

Open http://localhost:3000. Preserve existing credentials. The npm creator remains `npx agora-speaking-coach-demo@latest my-app`; a published version can differ from this local source. With the Agora CLI: `agora init my-app --recipe agora-speaking-coach-demo --project <project-id>`, then add `OPENAI_API_KEY` to `.env.local`.

## 6. How It Works

The start action fetches a combined RTC/RTM token and invites the agent with `requester_id`, `channel_name` and the lesson selection. `lib/agent-config.ts` builds instructions from the selected lesson only, plus a one-line summary of the previous and next lesson. The coach follows the lesson on screen; changing lesson on screen stops the agent and starts a new one on the same channel. Card marks ("Coach said it", "You said it"), task stars and the lesson summary are computed from the recognized transcript by `lib/progress.ts` and `lib/game.ts`. The strength and up to two improvements in the recap come from `POST /api/recap`; an improvement is kept only if its quote is a verbatim substring of a real learner turn. Tools are disabled by default; the transcript and recap do not persist beyond the page.

## 7. Customize for Your Business

Add a language with one pack file in `lib/curriculum/` and one line in `lib/lessons.ts`; no component or route changes. Edit the shared lesson skeleton in `lib/curriculum/skeleton.ts`, the coach's instructions in `lib/agent-config.ts`, public copy in `lib/presentation.ts`, and usage answers in `components/ScenarioFaq.tsx`. `lib/runtime-profile.ts` owns the model and voice defaults; `app/api/invite-agent/route.ts` owns the OpenAI GPT-Live and turn-detection settings. Existing repository, npm package and Recipe identifiers stay stable. Curriculum sources and the items flagged for native-speaker review are in [docs/curriculum-sources.md](docs/curriculum-sources.md).

## 8. Deployment & Validation

Follow [deployment instructions](https://github.com/AgoraIO-Community/agora-speaking-coach-demo/blob/main/README.md#deployment). Run `pnpm run verify`; Docker checks use `pnpm run verify:docker` separately. Inspect desktop and mobile pages, the non-Latin scripts, FAQ, and inline startup failure and retry. The automated and mocked checks do not contact Agora or OpenAI and do not establish real model behavior, language support on OpenAI GPT-Live through Agora, transcript events, interruption, the same-channel restart on lesson change, response timing or hosted connectivity. All lesson content was authored without native-speaker review. Live acceptance is separate. No publication or deployment is performed by this source update.

GPT-Live has no input-transcription or turn-detection configuration. The UI uses only real RTM transcript events; without learner turns, it cannot award transcript-based progress or generate personal feedback. No separate ASR or invented transcript is used. Tool extensions require MCP, not the retained legacy HTTP helper. See [validation](docs/openai-migration-validation.md).
