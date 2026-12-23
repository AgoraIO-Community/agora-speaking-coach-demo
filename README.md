# Agora Multilingual Speaking Coach Demo

## Managed TTS experiment

This branch defaults to Agora-managed ARES (English plus the selected language), GPT-4.1 mini (`gpt-4.1-mini`) and MiniMax `speech-2.8-turbo`. No OpenAI or TTS provider key is required. The SDK selects the managed LLM preset by omitting its key and custom URL. No reasoning or service-tier parameters are sent. Set `NEXT_PUBLIC_TTS_PROVIDER=cartesia` before building to compare managed Cartesia `sonic-3.6`. The browser builds a local summary from finalized learner turns. Set `NEXT_GEMINI_API_KEY` for additional written feedback. Managed TTS reads both languages directly unless `NEXT_PUBLIC_BASE_URL` enables the optional speech callback. Model/provider overrides other than the managed default require the selected provider’s own key.

Run `pnpm run verify:managed` for intercepted SDK serialization checks. `node --env-file=<private-env-file> --import tsx scripts/smoke-managed-tts.ts minimax --live` creates a short billed, isolated TTS-only session, then stops it; replace minimax with cartesia for comparison. It uses managed gpt-4o-mini only to isolate TTS, not as a fallback for the coach. See [test evidence](docs/managed-tts-review.md) for what was actually verified. The implementation and this section supersede older Gemini-TTS setup notes below.


[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

> This demo uses Agora Conversational AI v3 (`agora-agents` 3.x, Platform API `https://agents.api.agora.io`). The v2 implementation is kept on the [`v2` branch](https://github.com/AgoraIO-Community/agora-speaking-coach-demo/tree/v2).

A curriculum-driven speaking coach for English-speaking learners. Choose one of eight languages, a level and a lesson, then practice out loud with a voice coach that teaches toward that lesson's objective, corrects what you actually said and ends with a written recap.

**[Explore more voice AI demos on Agora Recipes →](https://recipes.agora.io/topics/popular-use-cases?utm_source=github&utm_medium=referral&utm_campaign=recipes_top10&utm_content=readme_topics_v1#recipes)**

[![Agora](https://img.shields.io/badge/Voice_AI-Agora-099DFD)](https://www.agora.io/en/products/conversational-ai-engine/)
[![Next.js](https://img.shields.io/badge/Next.js-black?logo=nextdotjs&logoColor=white)](https://nextjs.org/docs)
[![MIT License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

[Features](#features) · [Tech stack](#tech-stack) · [Run locally](#run-locally) · [Deploy to Vercel](#deploy-to-vercel) · [How it works](#how-it-works) · [Add a language](#add-a-language) · [Verification status](#verification-status) · [Limitations](#limitations) · [FAQ](#faq) · [Provenance](#recipe-provenance)

<a id="what-you-can-do"></a>
<a id="features"></a>

## Features

- Eight visible languages: Spanish, French, Greek, Portuguese, Japanese, Korean, Mandarin and Hindi. German remains registered.
- A curriculum held as data: one Beginner level, two units of two lessons each. Every lesson has can-do objectives, six vocabulary terms, one grammar or usage point, a four-line model dialogue and two common-error fixtures.
- Native script, a romanization and the English meaning wherever lesson content is shown for Greek, Hindi, Japanese and Korean.
- Live voice practice with the lesson shown on screen. The coach follows that lesson, speaks English by default, switches to target-language-only practice only when you ask for immersion, and asks you to repeat when it cannot recognize what you said.
- Managed TTS reads the target language in native script. Hosted apps can use a separate `speak` callback.
- A live transcript and a card rail of the lesson's six expressions with follow-along, marked "Coach said it", "You said it" or "On your own" from the recognized transcript. Spelling variants listed in the lesson data and close (near-miss) matches on finished learner turns also count; a close match is labelled "The coach understood you".
- A small game layer derived from the transcript: three tasks per lesson light up to three stars, lighting all three unlocks **Play the scene** (the coach plays the lesson's role in character, and finishing the tasks there earns a scene medal), and badges mark practice that happened. Nothing earned is taken away and there is no score.
- Saved progress in this browser only: best stars, scene medals, which cards you have said, practice days and badges. Transcripts, quotes and feedback are never saved. **Clear saved progress** removes it.
- An optional display name ("Call me") that the coach greets you by.
- A lesson switcher. Changing lesson restarts the coach on the same channel; language and level are fixed for a session.
- A written recap when the session ends: lessons covered, expressions you produced, one strength, up to two improvements that quote your real turns, and a suggested next lesson.
- Honest feedback. Feedback is based on recognized text. There is no pronunciation, accent or fluency scoring, and no CEFR, JLPT, TOPIK or other level is assigned to the learner. Frameworks only organize the lessons.

## Tech Stack

- **Frontend:** Next.js, React, TypeScript, the adopted agent-ui source (see [third-party notices](THIRD_PARTY_NOTICES.md)).
- **Voice AI:** Agora Conversational AI, `agora-agents` SDK, RTC and RTM.
- **Audio pipeline:** cascading, through Agora. Agora ARES speech recognition hears only English and the practice language → a coach text model (managed GPT-4.1 mini by default; Gemini, Anthropic or xAI selectable for evaluation) → managed MiniMax TTS (`speech-2.8-turbo`). With a public callback configured, the model calls a `speak` tool with native-script text, this app's `/api/coach-speak` validates it and asks Agora to say it as a separate utterance (see [How the speak tool works](#how-the-speak-tool-works)).
- **Recap** — the browser summarizes recognized turns and suggests a next step. Gemini can add optional written feedback.
- **Design:** a "sound stage" layout (rounded surfaces, black-and-blue dark mode and light mode), implemented as token and override CSS in `styles/agent-ui/stage-theme.css` and `app/globals.css` over the adopted UI source. No font files are bundled.

<a id="quick-start"></a>
<a id="run-it"></a>
<a id="try-it"></a>
<a id="conversation"></a>

## Getting Started

You need Node.js 24 (see `.nvmrc`), pnpm 9.15.9, an [Agora project](https://console.agora.io/) with Conversational AI enabled, and its App ID and App Certificate.

### Run Locally

#### Option 1: Agora CLI

The [Agora CLI](https://github.com/AgoraIO/cli) can create the project and write the Agora credentials for you:

```bash
agora init speaking-coach --recipe agora-speaking-coach-demo --project <your-project-id>
cd speaking-coach
```

`agora init` clones the recipe scaffold (without git history) and writes `.env.local` and `.agora/project.json`.

The CLI uses the published recipe scaffold, which can lag behind this repository. To run exactly this source, clone this repository and use Option 2.

#### Option 2: Manual

Clone or download this repository, then open a terminal in its directory.

```bash
pnpm install --frozen-lockfile

if [ ! -f .env.local ]; then
  cp env.local.example .env.local
fi
```

The first local install records its start time in `.agora-demo-install-time`. pnpm writes it before dependency resolution. With `npm install`, the install script reads the npm process start time when available. Reinstalling preserves the original value.

Create or select a project in [Agora Console](https://console.agora.io/). Open **Manage credentials** and copy its **App ID** and **Primary certificate** into `.env.local` ([instructions](https://docs.agora.io/en/introduction/console-setup)).

```dotenv
NEXT_PUBLIC_AGORA_APP_ID=your_agora_app_id
NEXT_AGORA_APP_CERTIFICATE=your_agora_app_certificate
```

| Variable | Scope | Required | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_AGORA_APP_ID` | Public, build and runtime | Yes | Agora project App ID |
| `NEXT_AGORA_APP_CERTIFICATE` | Server only | Yes | Signs RTC/RTM and Conversational AI tokens, and (unless `NEXT_TOOL_TOKEN_SECRET` is set) the speak tool tokens |
| `NEXT_GEMINI_API_KEY` | Server only | No | Key for the separate recap and optional Gemini coach only |
| `NEXT_PUBLIC_BASE_URL` | Public URL, server runtime | No | This app's public HTTPS URL. Agora calls `<url>/api/coach-speak` for the `speak` tool, so `localhost` does not work; use a deployment or a tunnel |
| `NEXT_LLM_PROVIDER` | Server only | No | Coach model for evaluation: `gemini`, `openai` (default), `anthropic` or `xai`. Starting fails with an error naming the missing key if that provider's key is not set |
| `NEXT_LLM_MODEL` | Server only | No | Overrides the selected provider's default model (see `LLM_PROVIDERS` in `lib/runtime-profile.ts`) |
| `NEXT_OPENAI_API_KEY` | Server only | Only for a BYOK model override | Ignored for managed GPT-4.1 mini |
| `NEXT_ANTHROPIC_API_KEY` | Server only | When `NEXT_LLM_PROVIDER=anthropic` | Anthropic key |
| `NEXT_XAI_API_KEY` | Server only | When `NEXT_LLM_PROVIDER=xai` | xAI key |
| `NEXT_TOOL_TOKEN_SECRET` | Server only | No | Signs the per-session tool tokens instead of the App Certificate |
| `NEXT_GEMINI_RECAP_MODEL` | Server only | No | Overrides the default `gemini-3.5-flash-lite` |
| `PROGRESS_STORE` | Server only | No | `off` (default), `memory` or `file`: an optional server mirror of the browser-saved progress per anonymous cookie. Not a login. `memory` is per server instance; `file` needs a writable disk, so neither suits serverless or multi-instance hosts |
| `PROGRESS_STORE_DIR` | Server only | No | Directory for `PROGRESS_STORE=file` (default `.scenario-data/progress`) |
| `NEXT_TASK_JUDGE` | Server only | No | `1` lets the recap text model mark a task done from the meaning of a finished learner turn, in addition to card matches |
| `NEXT_COACH_TOOLS` | Server only | No | Experimental and untested in a live session: `1` adds a read-only `getLessonProgress` tool beside `speak` |

The voice is deliberately not an environment setting: change `RUNTIME_PROFILE.tts.voice` in `lib/runtime-profile.ts` or set `voice` on a language pack. Never put the App Certificate or any provider key in browser code. See [env.local.example](env.local.example) for the template. Preserve any existing `.env.local`.

#### Start the app

```bash
pnpm run doctor
pnpm run dev
```

Open [http://localhost:3000](http://localhost:3000), choose a language, level and lesson, select **Start practice** and allow microphone access. The page itself starts no session and asks for no microphone permission. End the session with the hang-up button (**End conversation**) to see the recap. Each session ends automatically after 10 minutes; start again to continue.

`pnpm run doctor` checks the Node version, so it fails on any Node release other than 24.

### Create with npm

```bash
npx agora-speaking-coach-demo@latest my-app
cd my-app
```

Then follow the steps above. The destination must be new or empty; the creator does not install dependencies or configure credentials. `@latest` is the latest published version, which may differ from this repository. Maintainers: see [npm releases and Vercel automation](https://github.com/AgoraIO-Community/agora-speaking-coach-demo/blob/main/docs/npm-release.md).

### Verify

```bash
pnpm run verify
```

This runs, in order: `doctor`, `verify:template`, `lint`, `typecheck`, `verify:api`, `verify:conversation`, `verify:signal`, `verify:inspection`, `verify:scenario`, `verify:curriculum`, `verify:coaching`, `verify:game`, `verify:progress` and `build`. `pnpm run verify:docker` builds and starts the container and is run separately.

<a id="deployment"></a>

### Deploy to Vercel

[![Import into Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FAgoraIO-Community%2Fagora-speaking-coach-demo&env=NEXT_PUBLIC_AGORA_APP_ID%2CNEXT_AGORA_APP_CERTIFICATE&envDescription=Agora%20App%20ID%20and%20App%20Certificate&envLink=https%3A%2F%2Fdocs.agora.io%2Fen%2Fintroduction%2Fconsole-setup&project-name=agora-speaking-coach-demo&repository-name=agora-speaking-coach-demo)

1. Click the button to clone this repository into your Git account and import it into Vercel.
2. Select **Next.js** and Node.js 24.
3. Set `NEXT_PUBLIC_AGORA_APP_ID` and `NEXT_AGORA_APP_CERTIFICATE` under **Environment Variables**, then deploy.

The maintained Community demo uses GitHub Actions for production deployment after verification. README/documentation-only updates do not deploy; application, asset, dependency and build configuration changes on `main` do. See [maintainer deployment setup](https://github.com/AgoraIO-Community/agora-speaking-coach-demo/blob/main/docs/npm-release.md#production-website-deployment-with-github-actions) for credentials, path filters and manual deployment. The production workflow runs only in the Community repository.

### Docker

```bash
docker build --build-arg NEXT_PUBLIC_AGORA_APP_ID=YOUR_AGORA_APP_ID -t agora-speaking-coach-demo:local .
docker run --rm -p 3000:3000 --env-file .env.local agora-speaking-coach-demo:local
```

The App ID is embedded in the browser bundle at build time. The App Certificate, provider keys and `NEXT_PUBLIC_BASE_URL` are supplied only at container runtime.

## How It Works

There are two views.

1. **Landing and configuration.** Pick a language, level, unit and lesson. A lesson preview shows the objectives, vocabulary, grammar point, model dialogue and common errors beside the choice. **Start practice** is the one primary action.
2. **Agent view.** A lesson bar shows the current lesson and objective. The built-in live transcript sits beside a card rail of the lesson's new words and phrases. A lesson switcher and the voice dock complete the view. After **End conversation** the same area shows the written recap.

The browser joins RTC and RTM, then the coach uses the current lesson to guide practice. The default managed voice reads both languages directly. Each new agent receives its own UID.

<a id="how-the-speak-tool-works"></a>

### How the speak tool works

Set `NEXT_PUBLIC_BASE_URL` to a public HTTPS endpoint to enable the following optional flow. The example uses Greek.

1. ARES transcribes the learner (English plus the practice language only, with the lesson's six expressions as keywords).
2. The coach model writes its English reply, for example "Here's the phrase for good morning. Listen, then say it back.", and calls `speak` with `{ "text": "Καλημέρα", "language": "el" }`.
3. Agora runs the tool as an inline REST call: `POST <NEXT_PUBLIC_BASE_URL>/api/coach-speak?channel=…&lang=el` with a per-session bearer token bound to the channel and the language.
4. The route checks the token, accepts only the session's language, at most 160 characters, and for Greek, Hindi, Japanese and Korean only text that is in that script (romanization is rejected). It then calls the Conversational AI v3 session `speak` endpoint with `if_busy: queue`, which queues the message after the current utterance, and tells the model to end its turn.
5. Agora speaks the English reply, then the queued Greek phrase.
6. The route also records the line. The browser polls `GET /api/coach-speak` and shows the line in the transcript as a coach turn in native script unless Agora's own transcript already shows it, so "Coach said it" marks work either way.

In the scene round each character line is one `speak` call and the English reply stays empty, except for a short English hint when you ask for help. Greetings are spoken by TTS without the model, so they are English only.

**Your name (optional).** The landing page has a small "Call me" bubble beside the coach. A name you type there is kept in this browser only, in the same local store as saved progress, and **Clear saved progress** removes it too. It is never copied to the optional server progress store. It goes with each start request as `learner_name` (trimmed, single line, at most 40 characters, any script; invalid or empty values count as absent). The coach prompt gets it for that session only, as delimited data marked as a display name and never instructions. The server never logs it. With a name, the practice coach greets you by it and uses it now and then. Without one, it first asks what to call you. In the scene round the character stays in character and learns your name only if you give it in the scene. On name cards such as "Me llamo Alex", saying the phrase with your own name counts in every language. Name cards in every language show the name as typed, without automatic transliteration. The recap heading uses the name, but it is not sent to the recap model.

The coach follows the lesson shown on screen. If you ask for another lesson by voice, it tells you to choose it on screen. Choosing another lesson stops the agent, starts a new one on the same channel, and remounts the conversation component. Language and level are fixed for a session.

### Progress and recap

- **Cards and stars.** `lib/progress.ts` and `lib/game.ts` mark cards and tasks by matching the expressions in the recognized transcript (with listed spelling variants, near-miss matches for Latin and Greek, and romanized readings for non-Latin cards). No model is involved unless `NEXT_TASK_JUDGE=1`.
- **Deterministic recap.** Lessons covered, expressions you produced and the suggested next lesson come from `lib/progress.ts`.
- **Optional feedback.** If `NEXT_GEMINI_API_KEY` is set, the browser can request written feedback from `POST /api/recap`. The server checks quotations against recognized learner turns.
- **Saved progress.** Derived facts only (stars, medals, card tiers, practice days, badges and the optional display name) are kept in the browser's local storage. The transcript and recap live in the current page and are not saved. There are no accounts and no database; the optional server mirror (`PROGRESS_STORE`) stores the same derived facts.

### Architecture

```mermaid
flowchart TB
  Browser[Browser voice workspace] <-->|Audio over RTC| Agent[Agora managed agent]
  Agent -->|Speech to text| ARES[Agora ARES: English + practice language]
  Agent <-->|Text| LLM[Coach model: Managed GPT-4.1 mini]
  Agent -->|Text to speech| TTS[MiniMax TTS]
  Agent -->|speak tool call| Speak[Next.js /api/coach-speak]
  Speak -->|session speak, if_busy queue| Agent
  Agent -->|Transcript and events over RTM| Browser
  Browser -->|Spoken lines poll| Speak
  Browser -->|Token, invite, stop| Server[Next.js server]
  Browser -->|Recap request| Server
  Server -->|RTC and RTM tokens| Browser
  Server -->|Start and stop| Agent
  Server -->|Optional feedback over HTTPS| GeminiText[Gemini API]
  Curriculum[Curriculum data] -->|Selected lesson| Server
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for ownership, API contracts and the curriculum model.

<a id="add-a-language"></a>

## Add a Language

Languages are data. Adding one touches no component and no route.

1. Copy an existing pack in `lib/curriculum/` (for example `el.ts`) and write the new language's content for the four shared lessons. Set `id`, `name`, `nativeName`, `recognitionLocale` (the language's ARES locale from Agora's real-time transcription table) and `framework`. For non-Latin scripts declare `readingAid` and give every term a `reading`.
2. Import the pack in `lib/lessons.ts` and add it to the `PRACTICE_LANGUAGES` list. That is the one registry line.
3. Run `pnpm run verify:curriculum`. It checks the schema, lesson counts, reading aids and lesson-only prompts, and fails if a component or route hard-codes a language name or id.
4. Update `docs/curriculum-sources.md` with the framework used and the review items for the new content.

The picker, lesson views, cards, prompt, greeting, recognition locale, voice, the `speak` tool's language and request validation all derive from the registry. The shared English outline (objectives, setting, learner tasks) lives in `lib/curriculum/skeleton.ts`.

## Languages and Reading Aids

| Language | Code | ARES locale | Reading aid |
|---|---|---|---|
| Spanish | `es` | `es-ES` | None |
| French | `fr` | `fr-FR` | None |
| German | `de` | `de-DE` | None |
| Portuguese | `pt` | `pt-BR` | None |
| Japanese | `ja` | `ja-JP` | Modified Hepburn romaji |
| Korean | `ko` | `ko-KR` | Revised Romanization of Korean (2000) |
| Greek | `el` | `el-GR` | ELOT 743 / ISO 843-style transcription, stress accents kept |
| Hindi | `hi` | `hi-IN` | IAST-based romanization of spoken Hindi |

ARES recognizes English and the selected locale. Each pack specifies the reading conventions to show alongside its vocabulary.

### Coach model evaluation

`NEXT_LLM_PROVIDER` switches the coach model on the same pipeline, prompt and `speak` tool; restart the dev server after changing `.env.local`. All four use Agora's own LLM integrations:

| Provider | `NEXT_LLM_PROVIDER` | Key | Default model | How Agora calls it |
|---|---|---|---|---|
| Google Gemini | `gemini` | `NEXT_GEMINI_API_KEY` | `gemini-3.6-flash` | `Gemini` class, `style: "gemini"`, streamGenerateContent |
| OpenAI | `openai` | None for the default | `gpt-4.1-mini` (Agora managed) | `OpenAI` class, chat completions |
| Anthropic | `anthropic` | `NEXT_ANTHROPIC_API_KEY` | `claude-haiku-5-5` | `Anthropic` class, `style: "anthropic"`, Messages API |
| xAI | `xai` | `NEXT_XAI_API_KEY` | `grok-4.20-0309-non-reasoning` | `OpenAI` class on xAI's OpenAI-compatible URL, `vendor: "xai"` |

`NEXT_LLM_MODEL` overrides the model for a run. Defaults live in `LLM_PROVIDERS` in `lib/runtime-profile.ts`.

<a id="verification-status"></a>

## Verification Status

The groups below are kept separate on purpose.

### 1. Automated checks

Static and mocked checks; they do not contact Agora or Google. All pass: `lint`, `typecheck`, `verify:template`, `verify:api`, `verify:conversation`, `verify:signal`, `verify:inspection`, `verify:scenario`, `verify:curriculum`, `verify:coaching`, `verify:game`, `verify:progress` and `build`. `doctor` checks for Node 24 and fails on other Node versions. `verify:docker` has not been run for this version.

### 2. Mocked behavior

- `verify:api` exercises the real `agora-agents` SDK serialization with intercepted network transport and checks the invite, stop and token behavior, including the 600-second token lifetime. It pins the cascading start body (`asr.vendor: ares` with `asr.language` `en-US,<locale>` and the lesson keywords; Gemini `llm` with a BYOK credential and exactly the `speak` tool; the prompt in `agent.instructions`; Gemini `tts`) and runs `/api/coach-speak` against intercepted Agora v3 session `speak` and `list` endpoints: token binding, validation, `if_busy: queue`, failure handling and the browser read.
- `verify:conversation` pins the request shape of all four coach model providers and the missing-key errors.
- `verify:coaching` checks how speak lines merge into the transcript and that they mark "Coach said it" and the card tier exactly like coach speech.
- `verify:coaching` calls the recap route with an intercepted transport: no learner turns make no request, failures return an unavailable recap, and ungrounded quotes are dropped.
- `verify:game` and `verify:progress` cover card and task matching, stars, medals, badges, saved-history merging, the optional server store and the coach-tool switches.

### 3. Live sessions

An earlier live session on this pipeline exposed a request-shape bug in the Gemini coach-model request. It has been fixed and the request re-verified against the vendor API directly, but a full end-to-end live session has not been completed since the fix.

Not verified:

- How any language sounds through MiniMax TTS.
- That Agora accepts the comma-separated ARES language list from this SDK version (Agora documents the format; the SDK writes a single tag, so the app completes the request) and how well ARES hears an accented beginner.
- That each coach model calls `speak` reliably, keeps the English reply free of practice-language words, and ends its turn after the tool result.
- The order of speech: whether Agora's `if_busy: queue` waits for the model's text after the tool call.
- Whether Agora emits a transcript event for `speak` broadcasts (the browser fallback covers both cases).
- Tool calling with the optional Gemini and Anthropic styles (Agora's provider pages do not mention tools).
- Interruption and barge-in.
- The same-channel agent restart on lesson change, against real Agora.
- Microphone denial, connection failure and stop/restart cleanup in a real browser session, beyond the inline startup-failure state.
- Docker (`verify:docker` was not run).

### Content review

All lesson content, romanization and error fixtures were machine-authored without native-speaker review. [docs/curriculum-sources.md](docs/curriculum-sources.md) lists the framework verification limits and the items flagged for native-speaker review. Framework references there are marked verified or not verified individually; do not read them as verified where that file says otherwise.

### Live walkthrough

[docs/demo-walkthrough.md](docs/demo-walkthrough.md) is a script for running the live checks, with empty fields to record what was observed.

<a id="limitations"></a>

## Limitations

- Feedback comes from recognized text. Pronunciation, accent and fluency are not assessed, and no proficiency level is assigned.
- Card marks come from the model's own transcription. Matching handles listed spelling variants, accent-free Latin and Greek, near-misses and romanized readings, but other variants and expressions split across two turns are missed (see [docs/curriculum-sources.md](docs/curriculum-sources.md)).
- One Beginner level with four lessons per language.
- The ten-minute limit is enforced by the browser, not by a server-side cap.
- The sample token, invite and stop routes are not production login or abuse controls.
- The recap, TTS and coach models are third-party services; their data handling is external to this source.
- One managed voice handles both languages. Pronunciation may vary by language.
- The `speak` tool needs a public URL, so local development needs a tunnel.
- Spoken lines and the running agent's id are kept in server memory. On a multi-instance host the route finds the agent through Agora's list endpoint, but the transcript fallback may miss lines that another instance recorded.
- Optional server stores (`PROGRESS_STORE=memory`, the experimental progress tool) also live in one server process.

<a id="faq-and-limitations"></a>

## FAQ

### What should I say?

Follow the coach's first prompt. For example, in the "Greet someone and give your name" lesson, greet your neighbor and say your name using the expressions on the cards.

### What remains simulated?

Role-play is fictional. No orders, bookings or other actions are placed. Only small progress facts are saved in this browser. Feedback uses recognized text only; there are no pronunciation scores and no level ratings.

### Why can’t I start a voice session?

Check the microphone permission, selected input, Agora App ID, App Certificate and Conversational AI access. Check the public callback URL only when using the optional speech tool.

### Can I save a copy of the conversation?

Yes. Open Inspector from the header and select **Export session evidence** to download the current or latest call as JSON. Export it before starting another call or refreshing the page.

<a id="customize"></a>

### How do I adapt this demo?

Edit the shared lesson skeleton in `lib/curriculum/skeleton.ts`, a language pack in `lib/curriculum/`, the coach's instructions in `lib/agent-config.ts`, or the model, voice and provider defaults in `lib/runtime-profile.ts`. The `speak` tool contract lives in `lib/speak-tool.ts`. To add tools or retrieval, see [RAG](https://docs.agora.io/en/ai/build/custom-model-integration/custom-llm), [tool calling](https://docs.agora.io/en/ai/build/tools/custom-tools) or [MCP](https://docs.agora.io/en/ai/build/tools/mcp-tools); tools are already enabled in [Agent setup](app/api/invite-agent/route.ts).

<a id="recipe-provenance"></a>

## Recipe Provenance

- **Earlier versions:** up to 0.1.5 this recipe was a Spanish, French and German coach on a cascading Deepgram, OpenAI and MiniMax pipeline with nine phrases per language.
- **Pipeline references:** a speech-to-speech variant on Gemini Live pronounced target-language words poorly when switching from English, which led to this cascading pipeline with a speak tool. The cascade follows the installed `agora-agents` 2.14 SDK types, Agora's [speak endpoint](https://docs.agora.io/en/api-reference/api-ref/conversational-ai/speak), [ARES](https://docs.agora.io/en/ai/models/asr/ares), [MiniMax TTS](https://docs.agora.io/en/ai/models/tts/gemini) and LLM provider pages, and the earlier recipe's ARES language handling.
- **Preserved from earlier versions:** the RTC/RTM lifecycle, token handling and token-lifetime workaround, interruption handling, cleanup, the ten-minute limit, Inspector, Build, FAQ, adopted UI source and attribution, and Docker.

## License and Attribution

Licensed under the [MIT License](LICENSE). Retain the [third-party notices](THIRD_PARTY_NOTICES.md).

## More

- **[Recipes](https://recipes.agora.io/topics/popular-use-cases?utm_source=github&utm_medium=referral&utm_campaign=recipes_top10&utm_content=readme_topics_v1#recipes):** Explore more Agora demos and integrations.
- **[Docs](https://docs.agora.io/en/ai):** Learn how to build and extend voice agents.
- **[Console](https://console.agora.io/):** Create projects and manage credentials and usage.

Recent captions stay under the coach. Open full history with the small Transcript button. Cards show text, reading aid and meaning together. Greek cards include approximate English sound guides with uppercase stress; these are not IPA and have not been reviewed by a native speaker.


View URLs: `/`, `/practice`, and `/recap` share a persistent session layout. The root URL is the landing/setup view. Direct practice/recap entry without current session state returns to setup without microphone access. Browser navigation out of active practice uses the guarded stop flow; stop failure keeps practice open. Recap is retained while navigating to setup within this tab, but is not persisted across reloads. Practice cards retain colored progress highlights, streaming word highlights and collection badges while keeping sound guides visible.


Language picker: `DISPLAY_LANGUAGE_IDS` in `lib/lessons.ts` controls visible languages and order independently of the full `PRACTICE_LANGUAGES` registry. Visible order: Spanish, French, Greek, Portuguese, Japanese, Korean, Mandarin, Hindi. German remains registered with its original lessons and saved-progress support. Mandarin includes four original beginner lessons in simplified characters with tone-marked Hanyu Pinyin; native-speaker review and live recognition/pronunciation acceptance remain pending.

Name-card correction: every registered language shows the normalized name exactly as typed in the phrase, reading aid and English meaning. No automatic transliteration. For Korean, personalized cards use the formal name phrase 제 이름은 …입니다 to avoid guessing a suffix from the spelling of a foreign name. Original phrases remain accepted by transcript matching.


The landing lesson browser combines the horizontal journey and selected lesson in one panel. Use the side arrows or numbered steps to browse. Saved three-star lessons have completed marks; solid links follow contiguous completed lessons to the next step. Browsing further keeps future links dotted and highlights the route with dotted blue accents. Browsing never changes saved progress. The six word cards grow evenly within the panel.


Name personalization uses the same lesson data for setup cards, active practice cards, grammar examples, learner dialogue and the coach’s target phrases. Coach character names and labeled error fixtures remain fictional. Entered names remain browser-local to the current origin. Landing panels have independent paint layers to prevent animated backgrounds from clipping text.


## Coach appearance

The original cascade layout is retained in both black-and-blue dark mode and light mode. The landing view combines the horizontal journey, arrow navigation and all six lesson cards. The audio-reactive orb, pause control, recent captions, word highlights, collection effects, stars, scene medals, saved progress and recap remain available. Full transcript history opens from the small Transcript button; the session ends with an X. Theme selection persists in this browser. Theme styling must not replace the layout with the separate path and two-expression pager.

## Embedded preview

Serve the parent page and demo over HTTPS. Delegate microphone access with allow="microphone" on the iframe and permit the demo origin in the parent Permissions Policy. Allow a user gesture before voice starts. End voice before closing the preview. Navigation also requests a best-effort agent stop. If microphone access is blocked, open the demo in a new tab. Browser storage may be partitioned by the embedding site.
