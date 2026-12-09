# Agora Multilingual Speaking Coach Demo

[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

A curriculum-driven speaking coach for English-speaking learners. Choose one of eight languages, a level and a lesson, then practice out loud with a voice coach that teaches toward that lesson's objective, corrects what you actually said and ends with a written recap.

**[Explore more voice AI demos on Agora Recipes →](https://recipes.agora.io/)**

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
- **Audio pipeline:** speech-to-speech (MLLM). Gemini Live (`gemini-4-live`) hears the learner's audio and speaks the coach's reply through Agora. There is no separate speech-to-text, LLM or text-to-speech stage.
- **Recap:** one text request per session to the Gemini API (`gemini-3.5-flash-lite`) over REST.
- **Design:** a "sound stage" theme (midnight-indigo stage, rounded surfaces, one job per accent colour), implemented as token and override CSS in `styles/agent-ui/stage-theme.css` and `app/globals.css` over the adopted UI source. No font files are bundled.

<a id="quick-start"></a>
<a id="run-it"></a>
<a id="try-it"></a>
<a id="conversation"></a>

## Getting Started

You need Node.js 24 (see `.nvmrc`), pnpm 9.15.9, an [Agora project](https://console.agora.io/) with Conversational AI enabled, and a Google AI Studio API key from <https://aistudio.google.com/apikey>.

### Run Locally

#### Option 1: Agora CLI

The [Agora CLI](https://github.com/AgoraIO/cli) can create the project and write the Agora credentials for you:

```bash
agora init speaking-coach --recipe agora-speaking-coach-demo --project <your-project-id>
cd speaking-coach
```

`agora init` clones the recipe scaffold (without git history) and writes `.env.local` and `.agora/project.json`. It does not know about the Gemini key, so add it yourself:

```dotenv
NEXT_GEMINI_API_KEY=your_google_ai_studio_key
```

The CLI uses the published recipe scaffold, which can lag behind this repository. To run exactly this source, clone this repository and use Option 2.

#### Option 2: Manual

Clone or download this repository, then open a terminal in its directory.

```bash
pnpm install --frozen-lockfile

if [ ! -f .env.local ]; then
  cp env.local.example .env.local
fi
```

Create or select a project in [Agora Console](https://console.agora.io/). Open **Manage credentials** and copy its **App ID** and **Primary certificate** into `.env.local` ([instructions](https://docs.agora.io/en/introduction/console-setup)), together with your Google AI Studio key:

```dotenv
NEXT_PUBLIC_AGORA_APP_ID=your_agora_app_id
NEXT_AGORA_APP_CERTIFICATE=your_agora_app_certificate
NEXT_GEMINI_API_KEY=your_google_ai_studio_key
```

| Variable | Scope | Required | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_AGORA_APP_ID` | Public, build and runtime | Yes | Agora project App ID |
| `NEXT_AGORA_APP_CERTIFICATE` | Server only | Yes | Signs RTC/RTM and Conversational AI tokens |
| `NEXT_GEMINI_API_KEY` | Server only | Yes | Gemini Live through Agora, and the recap route |
| `NEXT_GEMINI_LIVE_MODEL` | Server only | No | Overrides the default `gemini-4-live` |
| `NEXT_GEMINI_RECAP_MODEL` | Server only | No | Overrides the default `gemini-3.5-flash-lite` |
| `NEXT_GEMINI_TURN_DETECTION` | Server only | No | Unset: Gemini's default server VAD. `custom`: tuned server VAD (low start / high end-of-speech sensitivity, 500 ms silence) |
| `NEXT_GEMINI_LANGUAGE_CODES` | Server only | No | `language_codes` (English plus the practice language, e.g. `['en', 'el']`) is sent by default; `off` omits it (debugging only) |
| `NEXT_GEMINI_CUSTOM_VOCABULARY` | Server only | No | Experimental: `on` sends the lesson's six expressions as `input_audio_transcription.custom_vocabulary` to bias recognition. Not documented by Agora; off by default |
| `PROGRESS_STORE` | Server only | No | `off` (default), `memory` or `file`: an optional server mirror of the browser-saved progress per anonymous cookie. Not a login. `memory` is per server instance; `file` needs a writable disk, so neither suits serverless or multi-instance hosts |
| `PROGRESS_STORE_DIR` | Server only | No | Directory for `PROGRESS_STORE=file` (default `.scenario-data/progress`) |
| `NEXT_TASK_JUDGE` | Server only | No | `1` lets the recap text model mark a task done from the meaning of a finished learner turn, in addition to card matches |
| `NEXT_COACH_TOOLS` | Server only | No | Experimental and untested: `1` registers a read-only `get_lesson_progress` tool for the coach. Needs `NEXT_PUBLIC_BASE_URL` |
| `NEXT_PUBLIC_BASE_URL` | Public | Only with coach tools | This app's public HTTPS URL, which Agora's cloud calls for the coach tool. Locally that means a tunnel such as ngrok |
| `NEXT_TOOL_TOKEN_SECRET` | Server only | No | Signs the per-session coach-tool tokens; defaults to the App Certificate |

With only the three required variables set, no public URL or tunnel is needed. The coach-tool progress lives in server memory, so with coach tools on, run a single instance.

Never put the App Certificate or the Gemini key in browser code. See [env.local.example](env.local.example) for the template. Preserve any existing `.env.local`.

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

[![Import into Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FAgoraIO-Community%2Fagora-speaking-coach-demo&env=NEXT_PUBLIC_AGORA_APP_ID%2CNEXT_AGORA_APP_CERTIFICATE%2CNEXT_GEMINI_API_KEY&envDescription=Agora%20App%20ID%20and%20App%20Certificate%20from%20Agora%20Console%20%28enable%20Conversational%20AI%20for%20the%20project%29%20and%20a%20Google%20AI%20Studio%20API%20key.&envLink=https%3A%2F%2Fdocs.agora.io%2Fen%2Fintroduction%2Fconsole-setup&project-name=agora-speaking-coach-demo&repository-name=agora-speaking-coach-demo)

1. Click the button to clone this repository into your Git account and import it into Vercel.
2. Select **Next.js** and Node.js 24.
3. Add `NEXT_PUBLIC_AGORA_APP_ID`, `NEXT_AGORA_APP_CERTIFICATE` and `NEXT_GEMINI_API_KEY` under **Environment Variables**, then deploy.

The maintained Community demo uses GitHub Actions for production deployment after verification. README/documentation-only updates do not deploy; application, asset, dependency and build configuration changes on `main` do. See [maintainer deployment setup](https://github.com/AgoraIO-Community/agora-speaking-coach-demo/blob/main/docs/npm-release.md#production-website-deployment-with-github-actions) for credentials, path filters and manual deployment. The production workflow runs only in the Community repository.

### Docker

```bash
docker build --build-arg NEXT_PUBLIC_AGORA_APP_ID=YOUR_AGORA_APP_ID -t agora-speaking-coach-demo:local .
docker run --rm -p 3000:3000 --env-file .env.local agora-speaking-coach-demo:local
```

The App ID is embedded in the browser bundle at build time. The App Certificate and Gemini key are supplied only at container runtime.

## How It Works

There are two views.

1. **Landing and configuration.** Pick a language, level, unit and lesson. A lesson preview shows the objectives, vocabulary, grammar point, model dialogue and common errors beside the choice. **Start practice** is the one primary action.
2. **Agent view.** A lesson bar shows the current lesson and objective. The built-in live transcript sits beside a card rail of the lesson's new words and phrases. A lesson switcher and the voice dock complete the view. After **End conversation** the same area shows the written recap.

When you start, the browser fetches a combined RTC/RTM token and asks the server to invite the managed agent with your language, level and lesson. The server builds the coach's instructions from that one lesson, plus a one-line summary of the previous and next lesson, and starts a Gemini Live agent. The browser publishes your microphone over RTC and receives the transcript, agent state and errors over RTM.

**Your name (optional).** The landing page has a small "Call me" bubble beside the coach. A name you type there is kept in this browser only, in the same local store as saved progress, and **Clear saved progress** removes it too. It is never copied to the optional server progress store. It goes with each start request as `learner_name` (trimmed, single line, at most 40 characters, any script; invalid or empty values count as absent). The coach prompt gets it for that session only, as delimited data marked as a display name and never instructions. The server never logs it. With a name, the practice coach greets you by it and uses it now and then. Without one, it first asks what to call you. In the scene round the character stays in character and learns your name only if you give it in the scene. On name cards such as "Me llamo Alex", saying the phrase with your own name counts in every language. Name cards in every language show the name as typed, without automatic transliteration. The recap heading uses the name, but it is not sent to the recap model.

The coach follows the lesson shown on screen. If you ask for another lesson by voice, it tells you to choose it on screen. Choosing another lesson stops the agent, starts a new one on the same channel, and remounts the conversation component. Language and level are fixed for a session.

### Progress and recap

- **Cards and stars.** `lib/progress.ts` and `lib/game.ts` mark cards and tasks by matching the expressions in the recognized transcript (with listed spelling variants, near-miss matches for Latin and Greek, and romanized readings for non-Latin cards). No model is involved unless `NEXT_TASK_JUDGE=1`.
- **Deterministic recap.** Lessons covered, expressions you produced and the suggested next lesson come from `lib/progress.ts`.
- **Written recap.** The strength and up to two improvements come from `POST /api/recap`, which calls a Gemini text model over REST. Any improvement whose quote is not a verbatim substring of a real learner turn is dropped. With no learner turns the recap says there is not enough evidence and no model is called. If the request fails, the recap is marked unavailable and the deterministic part still shows.
- **Saved progress.** Derived facts only (stars, medals, card tiers, practice days, badges and the optional display name) are kept in the browser's local storage. The transcript and recap live in the current page and are not saved. There are no accounts and no database; the optional server mirror (`PROGRESS_STORE`) stores the same derived facts.

### Architecture

```mermaid
flowchart TB
  Browser[Browser voice workspace] <-->|Audio over RTC| Agent[Agora managed agent]
  Agent <-->|Speech-to-speech| Gemini[Gemini Live]
  Agent -->|Transcript and events over RTM| Browser
  Browser -->|Token, invite, stop| Server[Next.js server]
  Browser -->|Recap request| Server
  Server -->|RTC and RTM tokens| Browser
  Server -->|Start and stop| Agent
  Server -->|Recap text request over HTTPS| GeminiText[Gemini API]
  Curriculum[Curriculum data] -->|Selected lesson| Server
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for ownership, API contracts and the curriculum model.

<a id="add-a-language"></a>

## Add a Language

Languages are data. Adding one touches no component and no route.

1. Copy an existing pack in `lib/curriculum/` (for example `el.ts`) and write the new language's content for the four shared lessons. Set `id`, `name`, `nativeName`, `geminiCode` and `framework`. For non-Latin scripts declare `readingAid` and give every term a `reading`.
2. Import the pack in `lib/lessons.ts` and add it to the `PRACTICE_LANGUAGES` list. That is the one registry line.
3. Run `pnpm run verify:curriculum`. It checks the schema, lesson counts, reading aids and lesson-only prompts, and fails if a component or route hard-codes a language name or id.
4. Update `docs/curriculum-sources.md` with the framework used and the review items for the new content.

The picker, lesson views, cards, prompt, greeting, Gemini language code and request validation all derive from the registry. The shared English outline (objectives, setting, learner tasks) lives in `lib/curriculum/skeleton.ts`.

## Languages and Reading Aids

| Language | Code | Gemini code | Reading aid |
|---|---|---|---|
| Spanish | `es` | `es` | None |
| French | `fr` | `fr` | None |
| German | `de` | `de` | None |
| Portuguese | `pt` | `pt-BR` | None |
| Japanese | `ja` | `ja` | Modified Hepburn romaji |
| Korean | `ko` | `ko` | Revised Romanization of Korean (2000) |
| Greek | `el` | `el` | ELOT 743 / ISO 843-style transcription, stress accents kept |
| Hindi | `hi` | `hi` | IAST-based romanization of spoken Hindi |

Each pack states its convention in full in `readingAid.convention`. The default voice (`Aoede`) is shared by all languages; a pack may set its own `voice`. To change the voice, set `voice` on the language pack or change the default in `lib/runtime-profile.ts`. Readings are shown on screen and used for matching, but are not sent to the model.

<a id="verification-status"></a>

## Verification Status

The groups below are kept separate on purpose.

### 1. Automated checks

Static and mocked checks; they do not contact Agora or Google. All pass: `lint`, `typecheck`, `verify:template`, `verify:api`, `verify:conversation`, `verify:signal`, `verify:inspection`, `verify:scenario`, `verify:curriculum`, `verify:coaching`, `verify:game`, `verify:progress` and `build`. `doctor` checks for Node 24 and fails on other Node versions. `verify:docker` has not been run for this version.

- `verify:api` exercises the real `agora-agents` SDK serialization with intercepted network transport and checks the invite, stop and token behavior, including the 600-second token lifetime.
- `verify:coaching` calls the recap route with an intercepted transport: no learner turns make no request, failures return an unavailable recap, and ungrounded quotes are dropped.
- `verify:game` and `verify:progress` cover card and task matching, stars, medals, badges, saved-history merging, the optional server store and the coach-tool switches.

### 2. Live sessions

Live voice sessions have been run on this build: session start, the greeting, turn-taking (after a turn-detection fix) and greeting the learner by name worked. Later changes have not yet been confirmed in a live session: language codes sent by default, the speaking-style prompt block, six-expression coaching and romanized-reading card matching. No response timings are reported.

Observed weaknesses:

- Target-language pronunciation is weak when the coach switches between English and the practice language inside one speech-to-speech reply.
- Recognition of learner speech in Greek was weak before language codes were enabled and is unverified since.

Not verified: interruption and barge-in, the same-channel restart on lesson change against real Agora, every language other than those tried, the experimental coach tool (`NEXT_COACH_TOOLS`), and the optional custom vocabulary.

### Content review

All lesson content, romanization and error fixtures were machine-authored without native-speaker review. [docs/curriculum-sources.md](docs/curriculum-sources.md) lists the framework verification limits and the items flagged for native-speaker review. Framework references there are marked verified or not verified individually; do not read them as verified where that file says otherwise.

### Live walkthrough

[docs/demo-walkthrough.md](docs/demo-walkthrough.md) is a script for running the live checks, with empty fields to record what was observed.

<a id="limitations"></a>

## Limitations

- Feedback comes from recognized text. Pronunciation, accent and fluency are not assessed, and no proficiency level is assigned.
- Card marks come from the model's own transcription. Matching handles listed spelling variants, accent-free Latin and Greek, near-misses and romanized readings, but other variants and expressions split across two turns are missed (see [docs/curriculum-sources.md](docs/curriculum-sources.md)).
- One voice per session; target-language pronunciation inside mixed English replies is a known weak point of a single speech-to-speech model.
- One Beginner level with four lessons per language.
- The ten-minute limit is enforced by the browser, not by a server-side cap.
- The sample token, invite and stop routes are not production login or abuse controls.
- The recap model and the live model are Google services; their data handling is external to this source.
- Optional server stores (`PROGRESS_STORE=memory`, coach-tool progress) live in one server process and do not work across instances.
- The audio pipeline is Gemini Live speech-to-speech, replacing the earlier Deepgram, OpenAI and MiniMax cascade, so there are no per-language MiniMax voice IDs.

<a id="faq-and-limitations"></a>

## FAQ

### What should I say?

Follow the coach's first prompt. For example, in the "Greet someone and give your name" lesson, greet your neighbor and say your name using the expressions on the cards.

### What remains simulated?

Role-play is fictional. No orders, bookings or other actions are placed. Only small progress facts are saved in this browser. Feedback uses recognized text only; there are no pronunciation scores and no level ratings.

### Why can’t I start a voice session?

Check browser microphone permission, the selected input device, your Agora App ID and App Certificate, Conversational AI access for the project, and `NEXT_GEMINI_API_KEY`. Use localhost or HTTPS. Run `pnpm run doctor` for local configuration checks, then use the page’s error message to guide a retry.

### Can I save a copy of the conversation?

Yes. Open Inspector from the header and select **Export session evidence** to download the current or latest call as JSON. Export it before starting another call or refreshing the page.

<a id="customize"></a>

### How do I adapt this demo?

Edit the shared lesson skeleton in `lib/curriculum/skeleton.ts`, a language pack in `lib/curriculum/`, the coach's instructions in `lib/agent-config.ts`, or the model and voice defaults in `lib/runtime-profile.ts`. For tools or retrieval, see [RAG](https://docs.agora.io/en/ai/build/custom-model-integration/custom-llm), [tool calling](https://docs.agora.io/en/ai/build/tools/custom-tools) or [MCP](https://docs.agora.io/en/ai/build/tools/mcp-tools); `lib/coach-tools.ts` is an experimental example of a REST tool wired into [Agent setup](app/api/invite-agent/route.ts).

<a id="recipe-provenance"></a>

## Recipe Provenance

- **Earlier versions:** up to 0.1.5 this recipe was a Spanish, French and German coach on a cascading Deepgram, OpenAI and MiniMax pipeline with nine phrases per language.
- **MLLM integration reference:** the [Real-time Voice (MLLM) recipe](https://recipes.agora.io/recipes/realtime-voice) was consulted. It uses OpenAI Realtime. The Gemini Live wiring follows the installed `agora-agents` 2.14 SDK types and [Google's Live API documentation](https://ai.google.dev/gemini-api/docs/live).
- **Preserved from earlier versions:** the RTC/RTM lifecycle, token handling and token-lifetime workaround, interruption handling, cleanup, the ten-minute limit, Inspector, Build, FAQ, adopted UI source and attribution, and Docker.

## License and Attribution

Licensed under the [MIT License](LICENSE). Retain the [third-party notices](THIRD_PARTY_NOTICES.md).

## More

- **[Recipes](https://recipes.agora.io/):** Explore more Agora demos and integrations.
- **[Docs](https://docs.agora.io/en/ai):** Learn how to build and extend voice agents.
- **[Console](https://console.agora.io/):** Create projects and manage credentials and usage.

Recent captions stay under the coach. Open full history with the small Transcript button. Cards show text, reading aid and meaning together. Greek cards include approximate English sound guides with uppercase stress; these are not IPA and have not been reviewed by a native speaker.


View URLs: `/`, `/practice`, and `/recap` share a persistent session layout. The root URL is the landing/setup view. Direct practice/recap entry without current session state returns to setup without microphone access. Browser navigation out of active practice uses the guarded stop flow; stop failure keeps practice open. Recap is retained while navigating to setup within this tab, but is not persisted across reloads. Practice cards retain colored progress highlights, streaming word highlights and collection badges while keeping sound guides visible.


Language picker: `DISPLAY_LANGUAGE_IDS` in `lib/lessons.ts` controls visible languages and order independently of the full `PRACTICE_LANGUAGES` registry. Visible order: Spanish, French, Greek, Portuguese, Japanese, Korean, Mandarin, Hindi. German remains registered with its original lessons and saved-progress support. Mandarin includes four original beginner lessons in simplified characters with tone-marked Hanyu Pinyin; native-speaker review and live recognition/pronunciation acceptance remain pending.

Name-card correction: every registered language shows the normalized name exactly as typed in the phrase, reading aid and English meaning. No automatic transliteration. For Korean, personalized cards use the formal name phrase 제 이름은 …입니다 to avoid guessing a suffix from the spelling of a foreign name. Original phrases remain accepted by transcript matching.


The landing lesson browser combines the horizontal journey and selected lesson in one panel. Use the side arrows or numbered steps to browse. Saved three-star lessons have completed marks; solid links follow contiguous completed lessons to the next step. Browsing further keeps future links dotted and highlights the route in dotted yellow. Browsing never changes saved progress. The six word cards grow evenly within the panel.


Name personalization uses the same lesson data for setup cards, active practice cards, grammar examples, learner dialogue and the coach’s target phrases. Coach character names and labeled error fixtures remain fictional. Entered names remain browser-local to the current origin. Landing panels have independent paint layers to prevent animated backgrounds from clipping text.
