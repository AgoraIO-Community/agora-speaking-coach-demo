# Speaking Coach Architecture

## Managed TTS experiment

This branch defaults to Agora-managed ARES (English plus the selected language), GPT-4.1 mini (`gpt-4.1-mini`) and MiniMax `speech-2.8-turbo`. No OpenAI or TTS provider key is required. The SDK selects the managed LLM preset by omitting its key and custom URL. No reasoning or service-tier parameters are sent. Set `NEXT_PUBLIC_TTS_PROVIDER=cartesia` before building to compare managed Cartesia `sonic-3.6`. The separate written recap still uses `NEXT_GEMINI_API_KEY`. Model/provider overrides other than the managed default require the selected provider’s own key.

Run `pnpm run verify:managed` for intercepted SDK serialization checks. `node --env-file=<private-env-file> --import tsx scripts/smoke-managed-tts.ts minimax --live` creates a short billed, isolated TTS-only session, then stops it; replace minimax with cartesia for comparison. It uses managed gpt-4o-mini only to isolate TTS, not as a fallback for the coach. See [test evidence](docs/managed-tts-review.md) for what was actually verified. The implementation and this section supersede older Gemini-TTS setup notes below.


## Scope

A curriculum-driven multilingual speaking coach. The learner picks a language, level and lesson; a managed voice agent teaches that lesson; a written recap follows. There are no accounts, server database or business tools. Transcript and recap live in the current page; export Inspector evidence before refreshing. Derived progress facts (stars, scene medals, card tiers, practice days, badges) and the optional display name are saved in browser local storage. Optional features, all off by default, are described under [Optional features](#optional-features). Do not claim a real order, booking, reminder or saved result, and do not request secrets or unnecessary personal identifiers.

## Session time limit

LandingPage enforces a ten-minute browser session deadline from successful startup. It reuses the manual stop flow, checks wall time every second and on focus/visibility changes, and retries failed stops every five seconds. Successful stop retains the transcript and shows a timeout notice; starting again resets the deadline. Effect cleanup removes the timer/listeners. This is not a server-side usage cap: closed pages, suspended devices and network failures can delay Agent shutdown.

The conversation header shows a small, muted countdown (10:00 left) immediately before the connection status. The last minute is highlighted, with an automatic-stop notice for screen readers. At the deadline the timer stays at 00:00 until stopping succeeds. Screen readers do not announce every tick.

## System Overview

One Next.js process owns the browser application and its HTTP routes. Agora cloud owns the managed agent, which runs a cascading pipeline: Agora ARES speech recognition (English plus the practice language only), a coach text model (Gemini by default; see the provider registry below) and managed MiniMax TTS. The model's normal reply is English. Practice-language text goes through the `speak` tool: Agora calls `POST /api/coach-speak` on this app, which validates the text and asks Agora's agent speak endpoint to say it after the reply. The browser is not a local speech or model runtime. The curriculum is TypeScript data in `lib/curriculum/`, registered in `lib/lessons.ts`. The server also makes one text request per session to the Gemini API for the written recap.

## Component Topology

```text
Browser microphone <-> Agora RTC <-> managed agent: ARES (en-US + practice locale)
                                                    -> coach model (llm.tools: speak)
                                                    -> Gemini TTS
Browser transcript <- Agora RTM <- managed agent (ASR text and agent speech text)
managed agent -- speak tool call --> Next.js POST /api/coach-speak --> Agora agent speak endpoint (APPEND)
Browser -- HTTPS --> Next.js: GET  /api/generate-agora-token
                              POST /api/invite-agent
                              POST /api/stop-conversation
                              GET  /api/coach-speak (spoken lines for the transcript)
                              POST /api/recap --> Gemini text API (REST)
                              optional: POST /api/judge-tasks, GET/PUT/DELETE /api/progress,
                                        /api/session-progress (progress tool)
Curriculum data -> selected lesson -> prompt -> agent (speak tool; no business tools)
```

## Request And Event Flow

1. The learner chooses language, level, unit and lesson on the landing view. Loading the page starts no session and requests no microphone access.
2. **Start practice** bootstraps RTM state when needed, then fetches a combined RTC/RTM token.
3. The browser logs into/subscribes to RTM and invites the managed agent. The invite body carries `requester_id`, `channel_name` and the lesson selection. The server validates it and the configuration (Agora credentials, `NEXT_GEMINI_API_KEY`, the selected coach model's key, `NEXT_PUBLIC_BASE_URL`), builds the prompt for that one lesson, attaches the `speak` tool bound to this channel and language, starts the cascading agent and records the agent id for the speak route. The response carries a `speech_token` for reading spoken lines.
4. RTC hooks join and publish the microphone after the StrictMode guard; the toolkit binds both transports.
5. Audio travels over RTC. Transcript, agent state, errors and reported metrics travel over RTM. The learner's transcript is ARES text; the coach's transcript is the text the agent speaks. One coach turn: the model writes English and calls `speak`; Agora posts the call to `/api/coach-speak`; the route validates it and calls Agora's speak endpoint with `APPEND`; TTS says the English reply, then the practice-language line as its own request. The browser polls `GET /api/coach-speak` every 1.5 s and merges accepted lines into the transcript as coach turns unless the RTM transcript already contains them.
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
- `lib/runtime-profile.ts`: non-secret defaults: ARES, the LLM provider registry, Gemini TTS model/voice/style, speak tool limits, turn detection, recap model.
- `lib/llm-providers.ts`: builds the coach model for the selected provider; reports a missing key by name.
- `lib/speak-tool.ts`: speak tool definition, channel- and language-bound tokens, text validation, per-channel agent and spoken-line registry. `app/api/coach-speak/route.ts`: runs the tool and serves spoken lines.
- `lib/spoken-lines.ts`: browser-safe merge of spoken lines into the transcript.
- `lib/recognition.ts`: writes the two ARES languages on the start request.
- `lib/agent-tools.ts`: business tool definitions. None are registered.
- `lib/conversation.ts`: transcript UID/text normalization.

Components and routes derive everything language-dependent from `lib/lessons.ts`; `verify:curriculum` fails if one hard-codes a language name or id.

## Authentication And Secrets

The App Certificate and provider keys stay in the Next.js server environment. Tokens are scoped and expiring; the browser receives tokens, never the certificate or a provider key. The public App ID is embedded into the client build and must match the server's project. The Gemini key (TTS, default coach model) and any other selected coach model key are passed to Agora in the agent start request; the Gemini key is also used by the recap route.

The speak tool is authenticated like the optional progress tool: HMAC-SHA256 tokens signed with `NEXT_TOOL_TOKEN_SECRET` (else the App Certificate) over purpose, subject and expiry (15 minutes). The tool token (purpose `speak`) is a constant `Authorization` header in the tool definition, which Agora does not pass to the model; its subject is `channel|language`, so it cannot voice another language or channel. The browser's `speech_token` (purpose `speech`) only reads spoken lines. Purposes are not interchangeable. Sample endpoints do not implement production user authentication or abuse controls.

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

`requester_id` and `channel_name` are required. `practice_language`, `level` and `lesson_id` are optional; omitted fields fall back to Spanish, `beginner` and `greetings`. Success: `200 { agent_id, create_ts, state: 'RUNNING', speech_token }`. Errors:

| Status | Body |
|---|---|
| 400 | `{ error: 'channel_name and requester_id are required' }` |
| 400 | `{ error: 'Unsupported practice_language: "xx". Supported: es, fr, ... }` (same shape for `level` and `lesson_id`) |
| 500 | `{ error: <message> }`, including `Missing required environment variable: NEXT_GEMINI_API_KEY (...)`, `... NEXT_PUBLIC_BASE_URL (...)`, `... NEXT_OPENAI_API_KEY (...)` (or the selected provider's key), `Invalid NEXT_PUBLIC_BASE_URL (...)` and `Unsupported NEXT_LLM_PROVIDER: ...` |

Each start uses a unique agent name, because names are unique per project and a lesson switch starts a new agent on the same channel.

### `POST /api/coach-speak?channel=<channel>&lang=<pack id>` (called by Agora)

Headers `Authorization: Bearer <speak token>`. Body (rendered by Agora from the tool call): `{ text, language, tool_call_id }`.

| Status | Body | When |
|---|---|---|
| 200 | `{ ok: true, status: 'queued', instruction }` | Text accepted and Agora's speak endpoint called with `{ text, priority: 'APPEND', interruptable: true }`; the line is recorded |
| 200 | `{ ok: false, error }` | Wrong language, not a string, empty, over 160 characters or 500 bytes, romanized text for a non-Latin pack, invalid JSON, no running agent, or Agora's speak call failed. The model reads the message |
| 401 | `{ error: 'Unauthorized' }` | Missing, expired, wrong-purpose token, or token for another channel or language |
| 503 | `{ error }` | Speak tool or Agora credentials not configured |

The agent id comes from the in-memory registry filled by the invite route, else from Agora's list endpoint (`channel`, `state=2`, newest `start_ts`).

### `GET /api/coach-speak?channel=<channel>&after=<seq>` (browser)

Headers `Authorization: Bearer <speech_token>`. Returns `200 { lines: [{ seq, agentId, text, language, at }] }` with `seq > after`; `401` for a bad token; `404` when the speak tool is not configured. Lines are kept in memory (100 per channel, 15-minute TTL). Because the agent registry and spoken lines live in one server process, a host that runs several instances can route Agora's tool call and the browser's poll to different instances; the lines then miss the transcript (speech itself is unaffected). Run a single instance or replace the registry with shared storage.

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
- `/api/session-progress` and the `get_lesson_progress` progress tool (`NEXT_COACH_TOOLS=1`, using `NEXT_PUBLIC_BASE_URL`): experimental and untested in a live session. The browser reports task and card progress; Agora's cloud calls the same route as an inline REST tool. Progress is held in server memory, so this needs a single instance.

No business tool is registered; the speak tool only voices practice-language text. New integrations require implementation and separate verification. See the [contributor guide](AGENTS.md) and [README](README.md#what-you-can-do).

## Curriculum Model

`lib/curriculum/schema.ts` defines level → unit → lesson. The English side of each lesson (title, can-do objectives, setting, learner tasks) lives once in `skeleton.ts`: one Beginner level, two units (Meeting people, Everyday needs) of two lessons each (`greetings`, `where-you-live`, `ordering`, `asking-for-help`). Each language pack supplies the target side of the same lessons:

| Part | Count |
|---|---|
| Vocabulary terms (text, reading where required, English) | 6 |
| Grammar or usage point | 1 |
| Model dialogue lines (coach first, alternating) | 4 |
| Common-error fixtures (learner form, corrected form, English explanation) | 2 |

A pack also declares `id`, `name`, `nativeName`, `recognitionLocale` (its ARES locale), an optional TTS `voice`, a `framework` citation and, for Greek, Hindi, Japanese and Korean, a `readingAid` with its romanization convention; every term in such a pack must then carry a `reading`. The pack type requires every lesson ID in the skeleton, so equal coverage is enforced by the compiler and by `verify:curriculum`. Error fixtures are teaching examples, never learner history.

`lib/lessons.ts` registers packs in `PRACTICE_LANGUAGES`. Adding a language is one pack file plus one registry line; the picker, lesson views, cards, prompt, greeting, recognition locale, voice, the speak tool language and request validation derive from it.

Each pack cites CEFR A1 / ACTFL Novice as the framework that organizes its lessons. Language-specific frameworks (JF Standard, JLPT, TOPIK, the Greek Certificate of Attainment) and the verification status of every framework are recorded in [docs/curriculum-sources.md](docs/curriculum-sources.md). Several references there are not verified (for example every CEFR page returned HTTP 403), and this document does not restate them as verified. Frameworks organize lessons; they never rate the learner. All content was authored without native-speaker review.

## Prompt Contract

`lib/agent-config.ts` builds the prompt from the selection. It injects only the selected language, level and lesson (objectives, setting, learner tasks, six terms, grammar point, model dialogue, error fixtures) and one line each for the previous and next lesson. The rest of the curriculum is never sent. The coach states the objective, models one expression at a time, has the learner produce it and suggests the next lesson on screen only after the targets are produced: the three learner tasks are the spine, and the wrap-up and "Play the scene" suggestion wait until the learner has tried all six card expressions (one natural opening at a time, tracked from the conversation since the coach cannot see the screen) or asks to stop. The scene round gives in-character openings for all six. It follows the lesson shown on screen: a voice request to change lesson, level or language is answered by pointing to the on-screen picker. English is the default; target-language-only practice requires an explicit request for immersion, and the coach returns to English on request or confusion. One question per turn, at most one correction, only for what the learner actually said; unclear recognition gets a request to repeat. Romanized readings are not sent: the lesson material carries native script and English meanings only, so the model cannot pass a transliteration to `speak`. A "Speaking and listening" block tells the coach that its normal reply is read by an English voice and must contain no practice-language words, script or romanization (it refers to expressions by their English meaning); that every practice-language expression, model line, correction or scene line goes through one `speak` call per turn with only native-script text and the pack id as `language`; that the spoken text comes after the reply, so the English lead-in comes first and nothing follows it; and that after a queued result it ends the turn. In the scene each character line is a `speak` call with an empty reply. The coach interprets a beginner's accented or mixed attempt against the lesson's expressions (the recognizer only knows English and the practice language), asking for a repeat instead of guessing. Greetings are spoken without the model and are English only; the scene greeting invites the learner to say hello, and the character's first line comes on the model's first turn. Feedback is based on recognized text; there is no pronunciation, accent or fluency scoring and no level is assigned.

## Speech And Model Configuration

Audio pipeline: cascading through Agora Conversational AI (`withStt` / `withLlm` / `withTts` in the `agora-agents` SDK), with the `speak` tool for practice-language speech. It replaces the earlier Deepgram, OpenAI and MiniMax cascade. A speech-to-speech variant on Gemini Live pronounced target-language words poorly when switching from English inside one reply; this cascade sends each target-language phrase through a speak tool instead. There is no MLLM switch: Agora's speak endpoint "is not supported when using `mllm` configuration".

| Setting | Value |
|---|---|
| Recognition | Agora ARES (managed, no key). `asr.language` is `en-US,<pack recognitionLocale>`, exactly two languages, the comma-separated form Agora documents for multiple ARES languages. agora-agents 2.14 has no ARES language option and writes one tag, so `lib/recognition.ts` completes the start request. `asr.keywords`: the lesson's six expressions (ARES allows 128). All eight locales are in Agora's real-time transcription table |
| Turn detection | VAD: 800 ms prefix padding, 160 ms to interrupt, 1200 ms silence ends a turn. Agora uses VAD for end of speech whenever more than one ARES language is set |
| Coach model | Provider registry `LLM_PROVIDERS` in `lib/runtime-profile.ts`, built by `lib/llm-providers.ts`, selected with `NEXT_LLM_PROVIDER` (default `gemini`) and optionally `NEXT_LLM_MODEL`. Prompt in `llm.system_messages` (Gemini Content form `{ role: 'user', parts: [{ text }] }` for Gemini, `{ role: 'system', content }` for the others), greeting and failure message on the LLM, history 60. Gemini params carry only the model (no output cap, since thinking tokens count against it); the other providers get 400 max tokens and temperature 0.6 |
| Tools | `enable_tools: true`. `llm.tools` holds the `speak` inline REST tool (POST, `{{args.text}}`, `{{args.language}}`, `{{tool_call_id}}` in the body, bearer token header, 5 s timeout); the experimental progress tool is added only with `NEXT_COACH_TOOLS=1` in practice |
| Speech output | Gemini TTS, `gemini-3.8-flash-tts` (`GeminiTTSModels.Flash38`), voice `Aoede` (a pack may set `voice`), a short delivery-only `style`. Google: "The TTS models detect the input language automatically"; style should not be used for accents |
| Speak delivery | Agora agent speak endpoint, `priority: APPEND` ("announces the message after the current interaction ends"), `interruptable: true`, text ≤ 512 bytes per Agora (the app caps 160 characters / 500 bytes) |
| Recap model | `gemini-3.5-flash-lite` over REST with `responseJsonSchema` (`NEXT_GEMINI_RECAP_MODEL` overrides) |

Coach model providers (all through Agora's own integrations; same prompt and tool):

| Id | Key | Default model | SDK class / wire |
|---|---|---|---|
| `gemini` | `NEXT_GEMINI_API_KEY` | `gemini-3.6-flash` | `Gemini`, `style: gemini`, streamGenerateContent with the key in the URL (Agora's Gemini LLM page) |
| `openai` | None for the default | `gpt-4.1-mini` (Agora managed) | `OpenAI`, `https://api.openai.com/v1/chat/completions` |
| `anthropic` | `NEXT_ANTHROPIC_API_KEY` | `claude-haiku-5-5` | `Anthropic`, `style: anthropic`, Messages API, `anthropic-version: 2023-06-01`, `max_tokens` |
| `xai` | `NEXT_XAI_API_KEY` | `grok-4.20-0309-non-reasoning` | `OpenAI` with `https://api.x.ai/v1/chat/completions` and `vendor: xai` (Agora's xAI page) |

`lib/runtime-profile.ts` holds the defaults as literals so client components can import it without bundling the server SDK; `verify:scenario` asserts the TTS model literal equals `GeminiTTSModels.Flash38`. `verify:api` and `verify:conversation` check serialization with intercepted transport.

Live verification is limited. An earlier live session exposed a Gemini request-shape bug in the coach model request; it has been fixed and the request re-verified against the vendor API directly, but a full end-to-end live session of this pipeline has not been completed since. Not verified: how any language sounds through Gemini TTS; whether Agora accepts the two-language ARES string from this request path and how ARES handles an accented beginner; tool-call reliability and English-only replies for each coach model; whether `APPEND` waits for the model's post-tool text (speech ordering between the reply and the speak line); whether Agora emits RTM transcripts for speak broadcasts; tool calling with the `anthropic` style; interruption; the same-channel restart on lesson change; and any response timing.

## Usage FAQ ownership

`components/ScenarioFaq.tsx` owns static usage answers; `styles/faq.css` owns disclosure styling, scrolling and transitions. Its header trigger and content share a Radix Dialog root in `LandingPage`. Dialog handles focus trapping, Escape/backdrop dismissal and returning focus to the trigger. FAQ has no session or business API calls.

## Visual design

"Sound stage" theme: a midnight-indigo stage, rounded surfaces and accents with one job each, implemented as token and override CSS in `styles/agent-ui/stage-theme.css` and `app/globals.css` over the adopted UIkit source. No font files are bundled.

## Token lifetime compatibility

Browser RTC/RTM tokens and server-side Agent/REST tokens use the shared ten-minute `TOKEN_LIFETIME_SECONDS` duration. Token builders take durations, not Unix expiry timestamps. Keep the App Certificate and ConvoAI-capable REST tokens on the server.

The Agent start/stop routes explicitly mint tokens with `ConvoAITokenBuilder.buildToken` and pass the supported SDK `authToken` / session `token` options. This avoids the `agora-agents` 2.14.0 / `agora-token` 2.0.7 positional-argument mismatch: the SDK helper otherwise treats publisher role `1` as a one-second token lifetime. Do not patch installed dependencies or add blanket overrides. `verify:api` exercises the real SDK serialization with intercepted network transport, decodes and verifies actual signed tokens, and checks a 600-second lifetime for browser, REST start, Agent RTC/RTM and REST stop tokens. Revisit the explicit-token compatibility path only after an upstream SDK correction passes this regression and live acceptance.

## Lint dependency security compatibility

The registry audit reports GHSA-g3hv-75wg-m249 in minimatch 10.2.6, including the latest typescript-estree 8.72.2 dependency range. A parent-scoped pnpm override selects minimatch 11.0.1 only for `@typescript-eslint/typescript-estree>minimatch`; it does not replace unrelated consumers. Node.js 24 satisfies its runtime requirement, and the caller uses the retained CommonJS `minimatch` function with `dot: true`. Recheck and remove this compatibility override when the upstream dependency range includes a patched version. Run the complete verification suite and an official-registry audit after lockfile updates.

## Shared practice UI — December 8, 2026

Conversation history is below the coach, lesson-card reading aids wrap, and End conversation uses an X. These layout components and styles are identical to the MLLM branch. SDK 2.16.1 is pinned in both variants. Recognition language candidates derive from the selected language pack plus English; the cascading pipeline, its speak tool and pipeline-specific diagnostics remain distinct.

## Transcript and pronunciation follow-up

Recent captions remain below the coach. A small Transcript button opens full history in an accessible dialog; there is no persistent chat box. Phrase cards show native text, a reading/sound guide, and meaning simultaneously without flipping. Greek vocabulary includes approximate English sound guides for all 24 expressions, with uppercase stress. Other packs retain existing reading aids, not newly authored phonetics. Guides are display-only and do not affect recognition matching or prompts. They have not received native-speaker review.

Reference rules: https://unstats.un.org/unsd/geoinfo/ungegn/docs/20th-gegn-docs/20th_gegn_WP90.pdf and greeting examples: https://www.ucy.ac.cy/ir/wp-content/uploads/sites/113/2023/09/INCOMING-SMS-FALL-2023-24-WELCOME-MEETING-01-09-2023.pdf . English sound guides are editorial approximations, not IPA or pronunciation scores.


View URLs: `/`, `/practice`, and `/recap` share a persistent session layout. The root URL is the landing/setup view. Direct practice/recap entry without current session state returns to setup without microphone access. Browser navigation out of active practice uses the guarded stop flow; stop failure keeps practice open. Recap is retained while navigating to setup within this tab, but is not persisted across reloads. Practice cards retain colored progress highlights, streaming word highlights and collection badges while keeping sound guides visible.


Language picker: `DISPLAY_LANGUAGE_IDS` in `lib/lessons.ts` controls visible languages and order independently of the full `PRACTICE_LANGUAGES` registry. Visible order: Spanish, French, Greek, Portuguese, Japanese, Korean, Mandarin, Hindi. German remains registered with its original lessons and saved-progress support. Mandarin includes four original beginner lessons in simplified characters with tone-marked Hanyu Pinyin; native-speaker review and live recognition/pronunciation acceptance remain pending.

Name-card correction: every registered language shows the normalized name exactly as typed in the phrase, reading aid and English meaning. No automatic transliteration. For Korean, personalized cards use the formal name phrase 제 이름은 …입니다 to avoid guessing a suffix from the spelling of a foreign name. Original phrases remain accepted by transcript matching.


LessonSetup receives saved history from LandingPage. The unified lesson browser derives completed nodes from per-language/level three-star records and solid links from the contiguous completed prefix. Selection changes preview content and the next start request, without writing progress. One active title, horizontal radio navigation and bounded previous/next arrows replace the separate vertical path panel. Word cards share available height; mobile uses page scrolling.


personalizeLesson unifies vocabulary, grammar examples and learner dialogue across LessonSetup, the game engine and getLessonContext. Personalized target phrases are JSON-quoted prompt data, not additional instructions; romanized readings still never reach the model. Scene prompts retain unpersonalized fictional material until the learner introduces themselves. Landing panels have independent compositing layers for rendering stability.
