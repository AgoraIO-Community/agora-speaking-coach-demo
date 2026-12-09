# Speaking Coach Architecture

## Scope

A curriculum-driven multilingual speaking coach. The learner picks a language, level and lesson; a managed voice agent teaches that lesson; a written recap follows. There are no accounts, server database or business tools. Transcript and recap live in the current page; export Inspector evidence before refreshing. Derived progress facts (stars, scene medals, card tiers, practice days, badges) and the optional display name are saved in browser local storage. Optional features, all off by default, are described under [Optional features](#optional-features). Do not claim a real order, booking, reminder or saved result, and do not request secrets or unnecessary personal identifiers.

## Session time limit

LandingPage enforces a ten-minute browser session deadline from successful startup. It reuses the manual stop flow, checks wall time every second and on focus/visibility changes, and retries failed stops every five seconds. Successful stop retains the transcript and shows a timeout notice; starting again resets the deadline. Effect cleanup removes the timer/listeners. This is not a server-side usage cap: closed pages, suspended devices and network failures can delay Agent shutdown.

The conversation header shows a small, muted countdown (10:00 left) immediately before the connection status. The last minute is highlighted, with an automatic-stop notice for screen readers. At the deadline the timer stays at 00:00 until stopping succeeds. Screen readers do not announce every tick.

## System Overview

One Next.js process owns the browser application and its HTTP routes. Agora cloud owns the managed agent, which runs Gemini Live as a speech-to-speech (MLLM) model: it hears the learner's audio and speaks the coach's reply directly, with no separate STT, LLM or TTS stage. The browser is not a local speech or model runtime. The curriculum is TypeScript data in `lib/curriculum/`, registered in `lib/lessons.ts`. The server also makes one text request per session to the Gemini API for the written recap.

## Component Topology

```text
Browser microphone <-> Agora RTC <-> managed agent <-> Gemini Live (speech-to-speech)
Browser transcript <- Agora RTM <- managed agent (Gemini input/output transcription)
Browser -- HTTPS --> Next.js: GET  /api/generate-agora-token
                              POST /api/invite-agent
                              POST /api/stop-conversation
                              POST /api/recap --> Gemini text API (REST)
                              optional: POST /api/judge-tasks, GET/PUT/DELETE /api/progress,
                                        /api/session-progress (coach tool)
Curriculum data -> selected lesson -> prompt -> agent (no tools by default)
```

## Request And Event Flow

1. The learner chooses language, level, unit and lesson on the landing view. Loading the page starts no session and requests no microphone access.
2. **Start practice** bootstraps RTM state when needed, then fetches a combined RTC/RTM token.
3. The browser logs into/subscribes to RTM and invites the managed agent. The invite body carries `requester_id`, `channel_name` and the lesson selection. The server validates it, builds the prompt for that one lesson and starts a Gemini Live agent.
4. RTC hooks join and publish the microphone after the StrictMode guard; the toolkit binds both transports.
5. Audio travels over RTC. Transcript, agent state, errors and reported metrics travel over RTM. Transcripts are Gemini's own input and output transcription.
6. Card marks, tasks, stars and game events are computed in the browser from the recognized transcript by `lib/progress.ts` and `lib/game.ts`. At the end of a session the derived facts are merged into browser-saved history (`lib/history.ts`, `lib/local-history.ts`) and badges are awarded (`lib/badges.ts`).
7. **Lesson switch.** The learner picks another lesson in the lesson bar. The browser stops the current agent; only if that stop succeeds does it invite a new agent on the same channel, RTM login and ten-minute deadline with the new `lesson_id`, and the conversation component remounts. The transcript of the earlier lesson is kept as a segment for the recap. If stopping or starting fails, an inline alert offers retry. Language and level are not switchable mid-session.
8. Renewal keeps the joined RTC UID, RTM login UID and channel consistent.
9. **End.** Ending stops the agent, logs out RTM and unmounts hook-owned RTC/microphone resources. The browser then builds the deterministic recap and posts the transcript to `/api/recap` for the written part. Retained evidence is not itself a saved result.

## Ownership Boundaries

- `components/LandingPage.tsx`: browser startup, RTM bootstrap, renewal, lesson switch, end orchestration and the ten-minute deadline.
- `components/LessonSetup.tsx`: landing/config view (language, level, unit/lesson, lesson preview, Start practice).
- `components/LessonBar.tsx`, `components/CardRail.tsx`, `components/RecapView.tsx`: agent view pieces (lesson bar and switcher, word cards, recap).
- `components/ConversationComponent.tsx`: RTC/microphone hooks, toolkit events and transcript snapshots.
- `components/ScenarioIdentity.tsx`: header with FAQ and Inspector triggers. `components/ScenarioFaq.tsx`: FAQ content.
- `app/api/generate-agora-token/route.ts`: RTM-capable token creation.
- `app/api/invite-agent/route.ts`: selection validation, privileged agent configuration and startup.
- `app/api/stop-conversation/route.ts`: idempotent agent stop.
- `app/api/recap/route.ts`: written recap request and grounding.
- `lib/curriculum/schema.ts`, `skeleton.ts`, one pack per language: curriculum model and content.
- `lib/lessons.ts`: language registry, lesson lookup and the lesson prompt context.
- `lib/agent-config.ts`: source of truth for coaching instructions and greeting. `lib/prompt-context.ts`: conversation boundary text.
- `lib/progress.ts`: transcript matching and per-lesson progress. `lib/recap.ts`: recap limits, prompt and grounding.
- `lib/runtime-profile.ts`: non-secret model and voice defaults.
- `lib/agent-tools.ts`: tool definitions. None are registered.
- `lib/conversation.ts`: transcript UID/text normalization.

Components and routes derive everything language-dependent from `lib/lessons.ts`; `verify:curriculum` fails if one hard-codes a language name or id.

## Authentication And Secrets

The App Certificate and the Gemini API key stay in the Next.js server environment. Tokens are scoped and expiring; the browser receives tokens, never the certificate or the Gemini key. The public App ID is embedded into the client build and must match the server's project. The Gemini key is passed to Agora in the agent start request and used by the recap route. Sample endpoints do not implement production user authentication or abuse controls.

## Runtime Modes

Local development runs one Next.js process at http://localhost:3000 using `.env.local`. Native production uses `pnpm run build` then `pnpm run start`. Docker runs the same app as non-root UID 1001 on port 3000, without a reverse proxy inside the image. The app can run as a single Next.js deployment, including a Next.js-compatible serverless host. No database is included.

```bash
docker build --build-arg NEXT_PUBLIC_AGORA_APP_ID=YOUR_AGORA_APP_ID -t agora-speaking-coach-demo:local .
docker run --rm -p 3000:3000 --env-file .env.local agora-speaking-coach-demo:local
```

Replace `YOUR_AGORA_APP_ID` with the public App ID used in `.env.local`. Next.js embeds that identifier in the browser bundle, so changing projects requires rebuilding the image. The App Certificate and Gemini key are supplied only at container runtime. `pnpm run verify:docker` builds the image with synthetic credentials, starts an isolated localhost-bound container and checks the home page and a scenario route. It does not contact Agora or Google and was not run for this change.

## API And External Contracts

All bodies are JSON.

### `GET /api/generate-agora-token?uid=<int>&channel=<name>`

Both parameters optional; a missing or non-positive `uid` gets a random one, a missing `channel` gets a generated name. Returns `200 { token, uid, channel }` (uid as a string). Errors: `500 { error: 'Agora credentials are not set' }`, or `500 { error: 'Failed to generate Agora token', details }`.

### `POST /api/invite-agent`

```json
{ "requester_id": "1234", "channel_name": "top10-multilingual-speaking-coach-...",
  "practice_language": "el", "level": "beginner", "lesson_id": "ordering" }
```

`requester_id` and `channel_name` are required. `practice_language`, `level` and `lesson_id` are optional; omitted fields fall back to Spanish, `beginner` and `greetings`. Success: `200 { agent_id, create_ts, state: 'RUNNING' }`. Errors:

| Status | Body |
|---|---|
| 400 | `{ error: 'channel_name and requester_id are required' }` |
| 400 | `{ error: 'Unsupported practice_language: "xx". Supported: es, fr, ... }` (same shape for `level` and `lesson_id`) |
| 500 | `{ error: <message> }`, including `Missing required environment variable: NEXT_GEMINI_API_KEY (...)` |

Each start uses a unique agent name, because names are unique per project and a lesson switch starts a new agent on the same channel.

### `POST /api/stop-conversation`

Body `{ agent_id }`. Success `200 { success: true }`; an agent that is already stopping or gone returns `200 { success: true, state: 'already-stopping' }`. Errors: `400 { error: 'agent_id is required' }`, `500 { error: <message> }`.

### `POST /api/recap`

Body:

```json
{ "practice_language": "es",
  "transcript": [ { "role": "agent", "text": "..." }, { "role": "user", "text": "..." } ] }
```

Responses:

| Status | Body | When |
|---|---|---|
| 200 | `{ available: true, strength, improvements: [{ quote, suggestion }] }` | Model result after grounding; at most two improvements |
| 200 | `{ available: false, reason: 'Not enough evidence for personal feedback: ...' }` | No learner turns; no model call is made |
| 200 | `{ available: false, reason }` | Missing `NEXT_GEMINI_API_KEY`, non-OK model response, unusable result, timeout or network failure |
| 400 | `{ error: 'Request body must be JSON' }` | Unparseable body |
| 400 | `{ error: 'Unsupported practice_language: ... Supported: ...' }` | Unknown language |
| 400 | `{ error: 'transcript must be an array of { role, text }' }` | Missing or non-array transcript |

Input is trimmed to the most recent 80 turns, 400 characters per turn and 12,000 characters in total. Grounding keeps an improvement only if its quote is a verbatim substring of a learner turn that was sent; duplicates are dropped. The request has a 20-second timeout.

### Optional features

- `POST /api/judge-tasks` (`NEXT_TASK_JUDGE=1`): the recap text model may mark an open task done from a finished learner turn; a verdict is kept only if its turn exists, the task is open and its quote is a verbatim substring of that turn. Off or failing returns `200 { available: false }`.
- `/api/progress` (`PROGRESS_STORE=memory|file`): a mirror of the browser's derived progress per anonymous learner cookie. Not a login and not cross-device identity. `memory` is per process; `file` needs a writable disk.
- `/api/session-progress` and the `get_lesson_progress` coach tool (`NEXT_COACH_TOOLS=1` plus `NEXT_PUBLIC_BASE_URL`): experimental and untested. The browser reports task and card progress; Agora's cloud calls the same route as an inline REST tool. Progress is held in server memory, so this needs a single instance and a public URL (a tunnel locally). Whether Agora passes REST tools to Gemini Live in MLLM mode has not been tested.

No business tool is registered. New integrations require implementation and separate verification. See the [contributor guide](AGENTS.md) and [README](README.md#what-you-can-do).

## Curriculum Model

`lib/curriculum/schema.ts` defines level → unit → lesson. The English side of each lesson (title, can-do objectives, setting, learner tasks) lives once in `skeleton.ts`: one Beginner level, two units (Meeting people, Everyday needs) of two lessons each (`greetings`, `where-you-live`, `ordering`, `asking-for-help`). Each language pack supplies the target side of the same lessons:

| Part | Count |
|---|---|
| Vocabulary terms (text, reading where required, English) | 6 |
| Grammar or usage point | 1 |
| Model dialogue lines (coach first, alternating) | 4 |
| Common-error fixtures (learner form, corrected form, English explanation) | 2 |

A pack also declares `id`, `name`, `nativeName`, `geminiCode`, a `framework` citation and, for Greek, Hindi, Japanese and Korean, a `readingAid` with its romanization convention; every term in such a pack must then carry a `reading`. The pack type requires every lesson ID in the skeleton, so equal coverage is enforced by the compiler and by `verify:curriculum`. Error fixtures are teaching examples, never learner history.

`lib/lessons.ts` registers packs in `PRACTICE_LANGUAGES`. Adding a language is one pack file plus one registry line; the picker, lesson views, cards, prompt, greeting, Gemini language code and request validation derive from it.

Each pack cites CEFR A1 / ACTFL Novice as the framework that organizes its lessons. Language-specific frameworks (JF Standard, JLPT, TOPIK, the Greek Certificate of Attainment) and the verification status of every framework are recorded in [docs/curriculum-sources.md](docs/curriculum-sources.md). Several references there are not verified (for example every CEFR page returned HTTP 403), and this document does not restate them as verified. Frameworks organize lessons; they never rate the learner. All content was authored without native-speaker review.

## Prompt Contract

`lib/agent-config.ts` builds the prompt from the selection. It injects only the selected language, level and lesson (objectives, setting, learner tasks, six terms, grammar point, model dialogue, error fixtures) and one line each for the previous and next lesson. The rest of the curriculum is never sent. The coach states the objective, models one expression at a time, has the learner produce it and suggests the next lesson on screen only after the targets are produced: the three learner tasks are the spine, and the wrap-up and "Play the scene" suggestion wait until the learner has tried all six card expressions (one natural opening at a time, tracked from the conversation since the coach cannot see the screen) or asks to stop. The scene round gives in-character openings for all six. It follows the lesson shown on screen: a voice request to change lesson, level or language is answered by pointing to the on-screen picker. English is the default; target-language-only practice requires an explicit request for immersion, and the coach returns to English on request or confusion. One question per turn, at most one correction, only for what the learner actually said; unclear recognition gets a request to repeat. Romanized readings are not sent: the lesson material carries native script and English meanings only, so the model cannot voice a transliteration. A "Speaking and listening" block tells the coach to say each target expression as its own complete phrase with native pronunciation and a brief pause around it (never single target words spliced into English sentences), a little slower the first time, never to pronounce romanization, to speak the scene as a native speaker, and to interpret a beginner's accented or mixed attempt against the lesson's expressions, asking for a repeat instead of guessing. Feedback is based on recognized text; there is no pronunciation, accent or fluency scoring and no level is assigned.

## Speech And Model Configuration

Audio pipeline: Gemini Live speech-to-speech through Agora Conversational AI, using `GeminiLive` and `withMllm()` from the `agora-agents` SDK. This replaces the earlier Deepgram, OpenAI and MiniMax cascade.

| Setting | Value |
|---|---|
| Model | `gemini-4-live` (`NEXT_GEMINI_LIVE_MODEL` overrides) |
| Voice | `Aoede` default from `RUNTIME_PROFILE.mllm.voice`; a language pack may set its own `voice` (none does yet). To change it, set `voice` on the language pack or change the default in `lib/runtime-profile.ts` |
| `language_codes` | Sent by default: `['en', <language geminiCode>]`, BCP-47 codes from Google's Live API language table (`pt` uses `pt-BR`). The SDK sends it for 3.8 models only. `NEXT_GEMINI_LANGUAGE_CODES=off` omits it (debugging only) |
| Transcription | User and agent transcription on. Experimental, off by default: `NEXT_GEMINI_CUSTOM_VOCABULARY=on` adds `params.input_audio_transcription.custom_vocabulary` with the lesson's six expressions (Google documents speech biasing for `gemini-3.8-live`; Agora does not document passing it through) |
| Modalities | Audio in, audio out |
| Turn detection | Gemini's default server VAD (no `turn_detection` block). `NEXT_GEMINI_TURN_DETECTION=custom` sends server VAD with 300 ms prefix padding, 500 ms silence, low start sensitivity, high end sensitivity. Speaking over the coach interrupts it |
| Instructions and greeting | On the vendor (`mllm.params.instructions`); agent-level instructions are ignored in MLLM mode |
| Tools | Disabled (`enable_tools: false`) unless the experimental coach tool is enabled |
| Recap model | `gemini-3.5-flash-lite` over REST with `responseJsonSchema` (`NEXT_GEMINI_RECAP_MODEL` overrides) |

`lib/runtime-profile.ts` holds the defaults as literals so client components can import it without bundling the server SDK; `verify:scenario` asserts the model literal equals the SDK's `GeminiLiveModels.Live4`.

The integration follows the installed `agora-agents` 2.14 SDK types and Google's Live API documentation; the Agora Real-time Voice (MLLM) recipe, which uses OpenAI Realtime, was consulted as the MLLM reference. `verify:api` checks serialization with intercepted transport.

Live sessions on this build confirmed session start, the greeting, turn-taking (after a turn-detection fix) and greeting the learner by name. Not yet confirmed live: language codes sent by default, the speaking-style prompt block, six-expression coaching and romanized-reading card matching. Observed: target-language pronunciation is weak when the model switches between English and the practice language within a reply, and Greek learner recognition was weak before language codes were enabled (unverified since). Not verified: whether Agora passes `custom_vocabulary` through, interruption, the same-channel restart on lesson change, the coach tool and response timings. Google documents `language_codes` as a recognition bias for Live transcription and states native audio models choose their spoken language themselves.

## Usage FAQ ownership

`components/ScenarioFaq.tsx` owns static usage answers; `styles/faq.css` owns disclosure styling, scrolling and transitions. Its header trigger and content share a Radix Dialog root in `LandingPage`. Dialog handles focus trapping, Escape/backdrop dismissal and returning focus to the trigger. FAQ has no session or business API calls.

## Visual design

"Sound stage" theme: a midnight-indigo stage, rounded surfaces and accents with one job each, implemented as token and override CSS in `styles/agent-ui/stage-theme.css` and `app/globals.css` over the adopted UIkit source. No font files are bundled.

## Token lifetime compatibility

Browser RTC/RTM tokens and server-side Agent/REST tokens use the shared ten-minute `TOKEN_LIFETIME_SECONDS` duration. Token builders take durations, not Unix expiry timestamps. Keep the App Certificate and ConvoAI-capable REST tokens on the server.

The Agent start/stop routes explicitly mint tokens with `ConvoAITokenBuilder.buildToken` and pass the supported SDK `authToken` / session `token` options. This avoids the `agora-agents` 2.14.0 / `agora-token` 2.0.7 positional-argument mismatch: the SDK helper otherwise treats publisher role `1` as a one-second token lifetime. Do not patch installed dependencies or add blanket overrides. `verify:api` exercises the real SDK serialization with intercepted network transport, decodes and verifies actual signed tokens, and checks a 600-second lifetime for browser, REST start, Agent RTC/RTM and REST stop tokens. Revisit the explicit-token compatibility path only after an upstream SDK correction passes this regression and live acceptance.

## Lint dependency security compatibility

The registry audit reports GHSA-g3hv-75wg-m249 in minimatch 10.2.6, including the latest typescript-estree 8.72.2 dependency range. A parent-scoped pnpm override selects minimatch 11.0.1 only for `@typescript-eslint/typescript-estree>minimatch`; it does not replace unrelated consumers. Node.js 24 satisfies its runtime requirement, and the caller uses the retained CommonJS `minimatch` function with `dot: true`. Recheck and remove this compatibility override when the upstream dependency range includes a patched version. Run the complete verification suite and an official-registry audit after lockfile updates.

## Gemini 4 and shared practice UI

Agora SDK 2.16.1 is pinned. Gemini 4 Live uses preview routing for both start and stop, including the `agora-feature: gemini` header. No thinking budget is requested; omission uses provider defaults because no explicit off value is documented. Start-request tests cover all nine registered languages, sending English plus the selected pack code, as well as a lesson restart. Live recognition accuracy remains unverified.

Conversation history sits below the coach, cards show wrapping reading aids, and End conversation uses an X. These UI changes are shared with the cascading variant.

## Transcript and pronunciation follow-up

Recent captions remain below the coach. A small Transcript button opens full history in an accessible dialog; there is no persistent chat box. Phrase cards show native text, a reading/sound guide, and meaning simultaneously without flipping. Greek vocabulary includes approximate English sound guides for all 24 expressions, with uppercase stress. Other packs retain existing reading aids, not newly authored phonetics. Guides are display-only and do not affect recognition matching or prompts. They have not received native-speaker review.

Reference rules: https://unstats.un.org/unsd/geoinfo/ungegn/docs/20th-gegn-docs/20th_gegn_WP90.pdf and greeting examples: https://www.ucy.ac.cy/ir/wp-content/uploads/sites/113/2023/09/INCOMING-SMS-FALL-2023-24-WELCOME-MEETING-01-09-2023.pdf . English sound guides are editorial approximations, not IPA or pronunciation scores.


View URLs: `/`, `/practice`, and `/recap` share a persistent session layout. The root URL is the landing/setup view. Direct practice/recap entry without current session state returns to setup without microphone access. Browser navigation out of active practice uses the guarded stop flow; stop failure keeps practice open. Recap is retained while navigating to setup within this tab, but is not persisted across reloads. Practice cards retain colored progress highlights, streaming word highlights and collection badges while keeping sound guides visible.


Language picker: `DISPLAY_LANGUAGE_IDS` in `lib/lessons.ts` controls visible languages and order independently of the full `PRACTICE_LANGUAGES` registry. Visible order: Spanish, French, Greek, Portuguese, Japanese, Korean, Mandarin, Hindi. German remains registered with its original lessons and saved-progress support. Mandarin includes four original beginner lessons in simplified characters with tone-marked Hanyu Pinyin; native-speaker review and live recognition/pronunciation acceptance remain pending.

Name-card correction: every registered language shows the normalized name exactly as typed in the phrase, reading aid and English meaning. No automatic transliteration. For Korean, personalized cards use the formal name phrase 제 이름은 …입니다 to avoid guessing a suffix from the spelling of a foreign name. Original phrases remain accepted by transcript matching.


LessonSetup receives saved history from LandingPage. The unified lesson browser derives completed nodes from per-language/level three-star records and solid links from the contiguous completed prefix. Selection changes preview content and the next start request, without writing progress. One active title, horizontal radio navigation and bounded previous/next arrows replace the separate vertical path panel. Word cards share available height; mobile uses page scrolling.


personalizeLesson unifies vocabulary, grammar examples and learner dialogue across LessonSetup, the game engine and getLessonContext. Personalized target phrases are JSON-quoted prompt data, not additional instructions; romanized readings still never reach the model. Scene prompts retain unpersonalized fictional material until the learner introduces themselves. Landing panels have independent compositing layers for rendering stability.
