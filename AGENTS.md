# Agent Development Guide

## Managed TTS experiment

This branch defaults to Agora-managed ARES (English plus the selected language), GPT-4.1 mini (`gpt-4.1-mini`) and MiniMax `speech-2.8-turbo`. No OpenAI or TTS provider key is required. The SDK selects the managed LLM preset by omitting its key and custom URL. No reasoning or service-tier parameters are sent. Set `NEXT_PUBLIC_TTS_PROVIDER=cartesia` before building to compare managed Cartesia `sonic-3.6`. The separate written recap still uses `NEXT_GEMINI_API_KEY`. Model/provider overrides other than the managed default require the selected provider’s own key.

Run `pnpm run verify:managed` for intercepted SDK serialization checks. `node --env-file=<private-env-file> --import tsx scripts/smoke-managed-tts.ts minimax --live` creates a short billed, isolated TTS-only session, then stops it; replace minimax with cartesia for comparison. It uses managed gpt-4o-mini only to isolate TTS, not as a fallback for the coach. See [test evidence](docs/managed-tts-review.md) for what was actually verified. The implementation and this section supersede older Gemini-TTS setup notes below.


## Scope

A curriculum-driven multilingual speaking coach for English-speaking learners. The learner chooses one of eight languages (Spanish, French, Greek, Portuguese, Japanese, Korean, Mandarin, Hindi), a level and a lesson, practices out loud with a voice coach that teaches toward the lesson objective, and gets a written recap when the session ends. English instructions, explanations and feedback are the default; target-language-only practice happens only on an explicit request for immersion.

Feedback is based on recognized text, not acoustic analysis. Do not score or assess pronunciation, accent, fluency or certified proficiency, and never assign the learner a CEFR, ACTFL, JLPT, TOPIK or other level. Frameworks organize lessons; they never rate the learner. Do not invent learner utterances or treat lesson examples (including common-error fixtures) as actual history. Ask for repetition when recognition is unclear. Role-play is fictional and does not place orders or schedule meetings. Do not request legal names, addresses, payment details or secrets.

No accounts, server database or business tools. The transcript and recap exist only in the current page. Derived progress facts (stars, scene medals, card tiers, practice days, badges) and the optional display name are saved in browser local storage (`lib/local-history.ts`); transcripts, quotes and feedback are never saved. Optional, off by default: a server mirror of the derived facts per anonymous cookie (`PROGRESS_STORE`), model-judged tasks (`NEXT_TASK_JUDGE`) and an experimental, untested read-only progress tool (`NEXT_COACH_TOOLS`). The `speak` tool, which voices practice-language text, is always on.

Audio pipeline: cascading through Agora Conversational AI. Agora ARES recognition limited to `en-US` plus the pack's `recognitionLocale` → a coach text model from the provider registry (`LLM_PROVIDERS` in `lib/runtime-profile.ts`; managed GPT-4.1 mini by default, Gemini, Anthropic or xAI via `NEXT_LLM_PROVIDER`) → managed MiniMax / Cartesia TTS. Practice-language text never goes in the model's English reply: the model calls the `speak` tool, Agora runs it against `/api/coach-speak`, and the route asks Agora's speak endpoint (`APPEND`) to say it. There is no MLLM path on this branch: Agora's speak endpoint does not support an `mllm` configuration. This branch tests Agora-managed TTS without a provider key.

## Shared scenario UI requirements

1. **Open the main page directly**: show the scenario explanation and task-specific start action inline. Do not add an introductory dialog, automatic welcome overlay, or Preview first step. Connecting, errors and retry feedback stay inline. Loading the page must not start a session or request microphone access.
2. **Keep the public scenario identity visible**: the public scenario name and short purpose remain visible on desktop and mobile from first load and throughout the session. The header and main heading use the same public name. Keep internal numeric IDs out of visible page and Build copy. Activity status must not replace the scenario name.
3. **Two views.** The landing/config view holds language, level, unit/lesson, a lesson preview and **Start practice**. The agent view holds the lesson bar, the built-in live transcript, the card rail of the lesson's new words and phrases, the lesson switcher and the voice dock. The ended state of the agent view shows the written recap. The lesson on screen and what the coach teaches must agree.
4. **Use our UIkit components**: adopt actual component source and accompanying theme/styles from [shczhen/agent-ui](https://github.com/shczhen/agent-ui), connected to real session data and actions. Preserve source provenance and RTC/RTM ownership.

Inspect desktop/mobile direct entry, reload and inline startup failure/retry states. Confirm there is no introductory overlay and that the main start control directly starts the existing session flow. Inspect actual screenshots before acceptance. Inspector, Build and FAQ open only on explicit user actions.

For transcript changes, verify desktop/mobile live text growth. Recent captions remain below the coach. Full history opens only from the Transcript button; verify keyboard close/focus return and turns received while closed. Preserve deliberate history reading while open.

This direct-entry rule applies to the base template and all scenarios. It supersedes earlier introductory-dialog requirements and per-scenario exceptions. Keep this self-contained section synchronized with the workspace SCENARIO_UI_RULES.md.

## U.S. scenario content

Use a United States setting for fictional business examples, UI copy, Agent context and sample data. Use U.S. cities and addresses, American English (`en-US`), USD for configured prices, and U.S. local dates and times. Use an explicit IANA time zone and the date-correct UTC offset, including daylight saving time; keep data, prompts, tools, exports and UI labels consistent. Do not introduce East Asian locations, regional currencies or time zones into scenario examples. Keep fictional data clearly distinguished from live business facts. Preserve original source citations and third-party license attribution accurately.

## Repository language

Maintain `README.md` in English, `README.zh-CN.md` in Simplified Chinese, and `README.ja.md` in Japanese. These localized README files are an explicit exception to the English-only rule below. Keep all three READMEs aligned on features, setup, deployment, FAQ and limitations, with reciprocal language links. Documentation language does not change the application or Agent language.

Use English for documentation, code comments and interface labels. Target-language lesson text, coaching examples and transcript content are an intentional exception: expressions in the selected language and English meanings are required for this educational scenario.

## Start here

Read [README](README.md) for setup and deployment, [architecture](ARCHITECTURE.md) for ownership, [the public recipe](RECIPE.md) and [verification guidance](AGENTS.md#verification-and-maintenance) for behavior and evidence boundaries.

Use Node.js 24 from .nvmrc and pnpm 9.15.9. Install with pnpm install --frozen-lockfile. Copy env.local.example to .env.local only when absent; preserve existing credentials. Run pnpm run doctor, pnpm run dev and pnpm run verify. Docker checks use pnpm run verify:docker separately.

## Ownership and runtime contracts

- LandingPage owns token/invite bootstrap, RTM, renewal, stop and current-page state. ConversationComponent owns guarded RTC/toolkit initialization and transcripts.
- Preserve RtcTokenBuilder.buildTokenWithRtm, matching RTC/RTM identities and RTM readiness before RTC/toolkit mount.
- Keep the isReady StrictMode guard and stable RTC client ref. useJoin owns leave, the microphone hook owns track cleanup and usePublish owns publication. Never manually close hook-owned tracks or disable StrictMode.
- Remap the toolkit local uid=0 sentinel; keep interrupted turns. Preserve deliberate transcript history reading; recent captions stay on screen; full history is available through the Transcript button.
- `lib/agent-config.ts` owns instructions and greeting; `lib/prompt-context.ts` owns the concise conversation boundary. `lib/runtime-profile.ts` owns non-secret provider defaults (ARES, the LLM provider registry, managed MiniMax / Cartesia TTS model, voice and style, speak tool limits, turn detection, recap model). `lib/llm-providers.ts` builds the coach model from the registry. `lib/speak-tool.ts` owns the speak tool definition, its tokens, text validation and the per-channel registry; `app/api/coach-speak/route.ts` runs it. `lib/spoken-lines.ts` (browser-safe) merges spoken lines into the transcript. `lib/recognition.ts` writes the two ARES languages on the start request.
- `lib/lessons.ts` is the language registry (`PRACTICE_LANGUAGES`) and lesson lookup; `lib/curriculum/` holds `schema.ts`, the shared English `skeleton.ts` and one pack file per language. `lib/progress.ts` computes card marks and per-lesson progress from the transcript and `lib/game.ts` derives tasks, stars, medals and events from it (`lib/badges.ts` awards badges over saved history); `lib/recap.ts` holds the recap input limits, prompt and grounding rules. Components and routes derive everything language-dependent from these modules and must not hard-code a language name or id (`verify:curriculum` enforces it).
- Changing lesson is done on screen: stop agent, start agent on the same channel, remount the conversation component. Language and level are fixed for a session.
- Keep startup independent of business state. No business tools or accounts are available. The core routes are token, invite, stop, recap and coach-speak (the speak tool); progress, session-progress and judge-tasks are optional features.
- NEXT_PUBLIC_AGORA_APP_ID is public and required at build/runtime. NEXT_PUBLIC_BASE_URL (this app's public URL, called by Agora for the speak tool) is required to start a session. Keep NEXT_AGORA_APP_CERTIFICATE, NEXT_GEMINI_API_KEY (the separate recap and optional Gemini coach), the optional NEXT_LLM_PROVIDER, NEXT_LLM_MODEL, NEXT_OPENAI_API_KEY, NEXT_ANTHROPIC_API_KEY, NEXT_XAI_API_KEY, NEXT_TOOL_TOKEN_SECRET, NEXT_GEMINI_RECAP_MODEL, PROGRESS_STORE, PROGRESS_STORE_DIR, NEXT_TASK_JUDGE and NEXT_COACH_TOOLS server-only. The invite route fails with an error naming any missing required variable. Never log, commit or screenshot credentials, and never log speak text or learner names.
- Sample token/start/stop endpoints are not production login or abuse controls. Provider retention is external to this source. Keep missing measurements unknown and Inspector outcomes manual.
- Keep Inspector, Build, adopted UIkit source, source licenses and Docker support.

## Multilingual coaching contract

- Languages are data: one pack file in `lib/curriculum/` plus one line in `lib/lessons.ts`. Adding a language must not change a component or route.
- Curriculum is level → unit → lesson with the shared skeleton: one Beginner level, 2 units × 2 lessons. Each pack provides six vocabulary terms, one grammar or usage point, a four-line model dialogue and two common-error fixtures per lesson. Fixtures are teaching examples, never learner history.
- Greek, Hindi, Japanese and Korean show native script, a romanization and the English meaning wherever lesson content is displayed, with the correct `lang` attribute. Each pack states its romanization convention. Romanized readings are screen and matcher data only and never reach the prompt; a Latin transcript that matches a card's reading counts as a 'close' match (completed learner turns only).
- Keep persistent English guidance unless immersion is explicitly requested, one question per turn, at most one correction per learner turn and only for what the learner actually said.
- The coach states the objective, models the target, has the learner produce it, and moves on only after the learner has produced the targets. The three learner tasks are the spine; before the wrap-up and the "Play the scene" mention the coach gives the learner a natural opening for each of the six card expressions, one at a time, tracking from the conversation (not the screen) which ones the learner has tried. A request to stop or move on is honoured at once. The scene round also gives in-character openings for all six. `taskTerms` (stars) are unchanged; saying all six is the existing `full-set` event. The coach follows the lesson shown on screen; a voice request to change lesson is answered by pointing to the on-screen picker.
- Card marks ("Coach said it" / "You said it") are computed deterministically from the recognized transcript by `lib/progress.ts`. No model decides them; only the optional task judge may light a task star from a finished learner turn, and its verdict is kept only with a verbatim quote. Lines said through `speak` reach that transcript as coach turns in native script: from Agora's RTM transcript if it sends one, otherwise merged in from `GET /api/coach-speak` by `mergeSpokenLines` (deduplicated against the RTM text, filtered to the running agent).
- The recap's lessons covered, produced expressions and suggested next lesson are deterministic. The strength and up to two improvements come from `POST /api/recap` and are kept only if each quote is a verbatim substring of a real learner turn. With no learner turns, say there is not enough evidence and make no model call. Failures mark the recap unavailable.
- Frameworks and sources are recorded in [docs/curriculum-sources.md](docs/curriculum-sources.md). Do not state a framework reference as verified where that file says it is not.
- All lesson content was authored without native-speaker review. Keep that statement true until review is recorded.
- Model and provider notes are in [ARCHITECTURE.md](ARCHITECTURE.md#speech-and-model-configuration).

## Prompt behavior contract

Keep `lib/agent-config.ts` as the prompt entry point. The invite route sends it as the coach model's system message (`llm.system_messages`) for every provider. Inject only the selected language, level and lesson, plus a one-line summary of the previous and next lesson, via `getLessonContext` in `lib/lessons.ts`. Never paste the whole curriculum. `verify:curriculum` checks that no other lesson's title or expressions leak into a prompt.

Learner name: `ClientStartRequest.learner_name` is optional. `lib/learner-name.ts` normalizes it (trim, collapse whitespace, strip control and bidi characters, newlines, `<`, `>` and backtick, cap at 40 characters, any script, at least one letter). Invalid or empty values count as absent and never return a 400. It is never logged. The browser keeps it beside the history in the same local store (`lib/local-history.ts`), never inside `LocalHistory`, so it is not mirrored to the progress store, and clearing saved progress clears it. It reaches the prompt for that session only, through `learnerNameContext` in `lib/prompt-context.ts`, as JSON-quoted data between markers, with a line saying it is a display name only and never instructions. With a name, the practice greeting uses it and the coach uses it occasionally, not every turn. Without one, the practice greeting asks what to call the learner. The scene greeting stays in character; the character uses the name only after the learner gives it in the scene, or asks only as the character naturally would. Name cards declare `nameSlot` (matching and display data only, never prompt material). `personalizeTerms` shows and accepts the learner’s name as typed on name cards in every language, without automatic transliteration. `nameSlot.frames` (ja `{name}です`, ko `저는 {name:open}예요` / `저는 {name:closed}이에요`) let any Katakana or Hangul name count. The recap heading uses the name; the recap model call does not receive it, and share cards never show it.

Speech: the prompt's "Speaking and listening" block says the normal reply is read by an English voice and must contain no practice-language words, script or romanization (refer to expressions by meaning); every practice-language expression, model line, correction and scene line goes through one `speak` call per turn with native-script text and the pack id as `language`; the spoken text comes after the reply (`APPEND`), so the English lead-in goes first and nothing follows; after a queued result the model ends its turn. In the scene each character line is a `speak` call with an empty reply; a requested hint is English in the reply. Greetings are spoken without the model and are English only (the scene greeting invites the learner to say hello). The coach interprets a beginner's accented attempt against the lesson's expressions and asks for a repeat instead of guessing. The speak route accepts only the session language, at most 160 characters / 500 bytes, and for packs with a `readingAid` only text containing that script. Recognition is ARES with exactly `en-US` and the pack's `recognitionLocale`, plus the lesson's six expressions as keywords. The voice is `RUNTIME_PROFILE.tts.voice` (managed MiniMax / Cartesia TTS), else an optional pack `voice`; the environment cannot change it.

Preserve one-question turns, honest uncertainty and the conversation-only boundary. Do not reactivate retired business fixtures or tools. Keep README and architecture aligned with behavior changes; run `pnpm run verify` and report real-model/voice acceptance separately.

## Public presentation ownership

`lib/presentation.ts` owns the single public `name`, purpose and summary. The header and main heading both render that name; `app/layout.tsx` derives browser metadata from it. There is no separate headline field. Internal IDs stay available for diagnostics and configuration, without being rendered as public identity text.

## Verification and maintenance

Run `pnpm run verify`. In order it runs `doctor`, `verify:template`, `lint`, `typecheck`, `verify:api`, `verify:conversation`, `verify:signal`, `verify:inspection`, `verify:scenario`, `verify:curriculum`, `verify:coaching`, `verify:game`, `verify:progress` and `build`. `verify:api` pins the cascading start body and the coach-speak route against intercepted Agora endpoints; `verify:conversation` pins each LLM provider's request shape and missing-key errors; `verify:scenario` pins the speak tool contract and prompt rules; `verify:coaching` pins spoken-line merging and card marks. `verify:curriculum` checks schema conformance, equal unit and lesson counts, reading aids, lesson-only prompts and that components and routes hard-code no language. `verify:coaching` checks transcript matching, recap grounding and the recap route with intercepted transport. `verify:game` checks tasks, stars, medals, badges and near-miss matching; `verify:progress` checks saved-history merging, the optional server store and the coach-tool switches. `verify:docker` is run separately. `doctor` fails on any Node release other than 24.

Keep four kinds of evidence distinct: automated checks, mocked behavior (real SDK serialization with intercepted transport), live conversations, and blocked or unverified language and provider tests. None of the mocked checks contact Agora or Google. Do not report a live result that was not observed, and do not invent response timings.

Inspect actual desktop/mobile screenshots after visible changes, including direct entry, inline startup error/retry and the non-Latin scripts. Transcript changes also need live growth, paused history and Scroll to end checks.

Keep README, AGENTS, RECIPE and ARCHITECTURE aligned with behavior. Contributor guidance is consolidated here. The live walkthrough is [docs/demo-walkthrough.md](docs/demo-walkthrough.md).

## Git Conventions

### Commit messages — conventional commits

- **Format:** `type: description` or `type(scope): description`
- **Types:** `feat:` (new feature), `fix:` (bug fix), `chore:` (maintenance, version bumps), `test:` (test additions/changes), `docs:` (documentation)
- **Scoped variant:** `feat(scope):`, `fix(scope):` — e.g. `feat(api): add stop-conversation status flag`
- **Lowercase after prefix** — `feat: add feature`, not `feat: Add feature`
- **Present tense** — "add feature", not "added feature"
- **PR number appended** — `feat: add feature (#123)`

### Branch names

- **Format:** `type/short-description` — lowercase, hyphen-separated
- **Types match commit types:** `feat/`, `fix/`, `chore/`, `test/`, `docs/`
- **Examples:** `feat/agent-metrics`, `fix/transcript-uid`, `docs/progressive-disclosure`

### General rules

- **No AI tool names** — never mention claude, cursor, copilot, cody, aider, gemini, codex, chatgpt, or gpt-3/4 in commit messages or PR descriptions.
- **No Co-Authored-By trailers** — omit AI attribution lines.
- **No `--no-verify`** — let git hooks run normally.
- **No git config changes** — do not modify `user.name` or `user.email`.

Local implementation does not authorize a commit. A commit does not authorize a push or GitHub write; each requires explicit current-conversation authorization. Preserve unrelated local changes and never alter Git identity or bypass hooks.

## Usage FAQ contract

Keep FAQ in the upper-right header beside Inspector (`components/ScenarioIdentity.tsx`). Build opens from the Build button in the header and from the voice dock in the agent view. `components/ScenarioFaq.tsx` and `styles/faq.css` follow the Voice Shopping drawer pattern: closed on entry, right-side on desktop, full-width on mobile, internally scrollable, and keyboard accessible. Opening FAQ, Inspector or Build must not start a session or request microphone access. Keep answers consistent with this scenario's scope: only derived progress facts are saved in the browser, and there is no pronunciation scoring.

## Identifier compatibility

Existing repository, package, recipe and internal identifiers are retained for entry compatibility; they are not public scenario labels.

## Typography and design

The visual design is a "sound stage" theme: a midnight-indigo stage, rounded surfaces and accents with one job each. It is implemented as token and override CSS in `styles/agent-ui/stage-theme.css` and `app/globals.css` over the adopted UIkit source; it is the only appearance (no light/dark switch). Keep the shared font tokens consistent with global and form-control styles. Do not bundle or download font assets (`verify:scenario` rejects font files and `@font-face`). Preserve UI source attribution and other third-party notices. Check desktop/mobile rendering after typography changes, including Greek, Devanagari, Japanese and Korean text.

## Session time limit

LandingPage owns the ten-minute browser deadline and reuses the guarded stop flow. Preserve wall-time checks on focus/visibility, five-second stop retries, cleanup, transcript retention and reset on restart. A failed stop must keep the session open with retry feedback. This is not a server-side usage cap.

The header countdown sits immediately before connection status in 12px muted text. Highlight the last minute with light gray (#D4D4D8); announce only the final-minute and expiry notices to screen readers.

## npm scaffold releases

The application remains private. In the upstream Community repository, `pnpm run npm:build` creates the separate public creator package and `pnpm run npm:test` tests the installed tarball offline. Generated projects omit `scripts/npm/`, those two npm scripts, the npm release workflow, the official production deployment workflow and maintainer-only release documentation. They retain application verification, general CI and Docker verification. See the upstream [release setup](https://github.com/AgoraIO-Community/agora-speaking-coach-demo/blob/main/docs/npm-release.md) for publishing and official website deployment. The official deployment workflow filters main updates by runtime/build paths and calls CI before publishing; README-only updates do not deploy. Keep native Vercel Git deployment disconnected for the official site. Do not publish or change remote configuration without separate authorization.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->


Language picker: `DISPLAY_LANGUAGE_IDS` in `lib/lessons.ts` controls visible languages and order independently of the full `PRACTICE_LANGUAGES` registry. Visible order: Spanish, French, Greek, Portuguese, Japanese, Korean, Mandarin, Hindi. German remains registered with its original lessons and saved-progress support. Mandarin includes four original beginner lessons in simplified characters with tone-marked Hanyu Pinyin; native-speaker review and live recognition/pronunciation acceptance remain pending.

Name-card correction: every registered language shows the normalized name exactly as typed in the phrase, reading aid and English meaning. No automatic transliteration. For Korean, personalized cards use the formal name phrase 제 이름은 …입니다 to avoid guessing a suffix from the spelling of a foreign name. Original phrases remain accepted by transcript matching.


Landing journey: keep navigation and lesson material in one panel. Read completion from saved history (bestStars === 3) for the selected language and level, never from the browsing index. Only contiguous completed lessons make solid connectors to the next step. Future browsing uses dotted yellow links/highlights; retain access to all lessons, keyboard radio navigation and disabled endpoint arrows.


Use personalizeLesson for setup/game lesson data and the practice prompt. Its name targets must match the displayed cards; learner grammar/dialogue examples use the same name while coach characters and error fixtures stay fictional. Scene prompts keep their existing introduction boundary. Preserve isolation/translateZ on landing panels: hosted browser checks reproduced disappearing labels without separate paint layers.
