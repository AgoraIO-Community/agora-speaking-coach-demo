# Agora Multilingual Speaking Coach Demo

## Managed TTS experiment

The default session uses Agora-managed ARES, GPT-4.1 mini and MiniMax. The browser builds the recap locally. Only the Agora App ID and App Certificate are required.

Run `pnpm run verify:managed` for intercepted SDK serialization checks. `node --env-file=<private-env-file> --import tsx scripts/smoke-managed-tts.ts minimax --live` creates a short billed, isolated TTS-only session, then stops it; replace minimax with cartesia for comparison. It uses managed gpt-4o-mini only to isolate TTS, not as a fallback for the coach. See [test evidence](docs/managed-tts-review.md) for what was actually verified. The implementation and this section supersede older Gemini-TTS setup notes below.


## 1. Overview

A curriculum-driven speaking coach for English-speaking learners. Choose one of eight languages (Spanish, French, Greek, Portuguese, Japanese, Korean, Mandarin, Hindi), a Beginner lesson and practice out loud. The coach teaches toward the lesson objective, corrects what you actually said and the page ends with a written recap. English guidance is the default; target-language-only practice happens only on an explicit request for immersion.

Feedback is based on recognized text, not acoustic analysis. There is no pronunciation, accent or fluency scoring, and no CEFR, JLPT, TOPIK or other level is assigned. Frameworks organize lessons; they never rate the learner. Role-play is fictional. Only derived progress facts (stars, scene medals, collected cards, practice days, badges) are saved in the browser; no accounts or database. The only always-on tool, `speak`, voices practice-language text.

## 2. Try the Demo

Use [local setup](https://github.com/AgoraIO-Community/agora-speaking-coach-demo/blob/main/README.md#run-it). Choose a language, level and lesson, select `Start practice`, allow microphone access, and try the lesson tasks (each lights a star; three stars unlock **Play the scene**), for example Greek, "Order food and a drink politely". Switch lesson on screen if you like, then end the session to see the recap. Each session ends after ten minutes. A full end-to-end live session of this cascading pipeline has not been completed yet; an earlier live session exposed a coach-model request bug that has since been fixed; see the verification status in the README. The step-by-step script is in [docs/demo-walkthrough.md](docs/demo-walkthrough.md).

## 3. Architecture & Tech Stack

The Next.js server signs tokens and starts and stops an Agora voice agent. The client connects using RTC and receives transcripts through RTM. The curriculum lives in `lib/curriculum/`.

## 4. Prerequisites & Configuration

Use Node.js 24, pnpm 9.15.9 and an Agora project with Conversational AI enabled. If `.env.local` is missing, copy `env.local.example`. Set `NEXT_PUBLIC_AGORA_APP_ID` and server-only `NEXT_AGORA_APP_CERTIFICATE`. Leave `NEXT_PUBLIC_BASE_URL` blank for direct speech. A public URL enables the optional `speak` tool. Set server-only `NEXT_GEMINI_API_KEY` for additional feedback.

## 5. Quick Start

```bash
pnpm install --frozen-lockfile
pnpm run doctor
pnpm run dev
```

Open http://localhost:3000. Preserve existing credentials. The npm creator remains `npx agora-speaking-coach-demo@latest my-app`; a published version can differ from this local source. With the Agora CLI: `agora init my-app --recipe agora-speaking-coach-demo --project <project-id>`, then add `NEXT_GEMINI_API_KEY` and `NEXT_PUBLIC_BASE_URL` to `.env.local`.

## 6. How It Works

Each lesson starts an agent with a distinct UID. The browser tracks recognized expressions and tasks and summarizes practice using local progress. A lesson change restarts the agent in the same channel. If the server has Gemini credentials, it can add written feedback grounded in the transcript.

## 7. Customize for Your Business

Add a language with one pack file in `lib/curriculum/` and one line in `lib/lessons.ts`; no component or route changes. Edit the shared lesson skeleton in `lib/curriculum/skeleton.ts`, the coach's instructions in `lib/agent-config.ts`, public copy in `lib/presentation.ts`, and usage answers in `components/ScenarioFaq.tsx`. `lib/runtime-profile.ts` owns the LLM provider registry, TTS model, voice and speak limits; `lib/speak-tool.ts` owns the speak tool contract; `app/api/invite-agent/route.ts` owns the cascading pipeline and turn-detection settings. Existing repository, npm package and Recipe identifiers stay stable. Curriculum sources and the items flagged for native-speaker review are in [docs/curriculum-sources.md](docs/curriculum-sources.md).

## 8. Deployment & Validation

Follow [deployment instructions](https://github.com/AgoraIO-Community/agora-speaking-coach-demo/blob/main/README.md#deployment). Run `pnpm run verify`; Docker checks use `pnpm run verify:docker` separately. Inspect desktop and mobile pages, the non-Latin scripts, FAQ, and inline startup failure and retry. The automated and mocked checks do not contact Agora or any model provider and do not establish real model behavior, speak tool reliability, the speech order of `if_busy: queue`, how managed TTS sounds in each language, ARES recognition of learners, transcript events for speak broadcasts, interruption, the same-channel restart on lesson change, response timing or hosted connectivity. All lesson content was authored without native-speaker review. Live acceptance is separate. No publication or deployment is performed by this source update.


Language picker: `DISPLAY_LANGUAGE_IDS` in `lib/lessons.ts` controls visible languages and order independently of the full `PRACTICE_LANGUAGES` registry. Visible order: Spanish, French, Greek, Portuguese, Japanese, Korean, Mandarin, Hindi. German remains registered with its original lessons and saved-progress support. Mandarin includes four original beginner lessons in simplified characters with tone-marked Hanyu Pinyin; native-speaker review and live recognition/pronunciation acceptance remain pending.


Browse the horizontal lesson journey and preview in one panel. Arrows and numbered steps change the selected lesson. Completion comes from saved three-star progress; exploring future lessons keeps the route dotted and does not mark lessons complete.


## Coach appearance

The original cascade layout is retained in both black-and-blue dark mode and light mode. The landing view combines the horizontal journey, arrow navigation and all six lesson cards. The audio-reactive orb, pause control, recent captions, word highlights, collection effects, stars, scene medals, saved progress and recap remain available. Full transcript history opens from the small Transcript button; the session ends with an X. Theme selection persists in this browser. Theme styling must not replace the layout with the separate path and two-expression pager.
