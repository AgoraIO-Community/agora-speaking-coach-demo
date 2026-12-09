# Demo walkthrough

A script for a live end-to-end run of the Multilingual Speaking Coach.

The "Expected" column is what the code and prompt are designed to do, not a recorded observation. An earlier live session on this pipeline exposed a coach-model request bug, since fixed and re-checked against the vendor API directly; a full end-to-end live run after the fix has not been recorded yet. Fill in "Observed / timing" as you go and record failures as they happen. Do not copy the expected text into the observed field.

## Prerequisites

- Node.js 24 and pnpm 9.15.9. `pnpm run doctor` fails on any other Node release.
- An Agora project with Conversational AI enabled, with its App ID and App Certificate.
- A Google AI Studio API key from <https://aistudio.google.com/apikey> (Gemini TTS, default coach model, recap). For a model comparison also the OpenAI, Anthropic and xAI keys.
- A public URL that reaches the dev server, for example `ngrok http 3000`; Agora calls it for the `speak` tool.
- A browser with a working microphone, on localhost or HTTPS.
- Optional: a speaker of Greek, Hindi and one more language to judge the coach's output. The lesson content has not been reviewed by a native speaker ([flagged items](curriculum-sources.md#items-flagged-for-native-speaker-review)).

## Setup

```bash
pnpm install --frozen-lockfile
[ -f .env.local ] || cp env.local.example .env.local
# Set NEXT_PUBLIC_AGORA_APP_ID, NEXT_AGORA_APP_CERTIFICATE, NEXT_GEMINI_API_KEY
# and NEXT_PUBLIC_BASE_URL (the tunnel's https URL)
pnpm run verify
pnpm run dev
```

With the Agora CLI, `agora init` writes the Agora credentials into `.env.local`; add `NEXT_GEMINI_API_KEY` and `NEXT_PUBLIC_BASE_URL` yourself. Open <http://localhost:3000>. Keep the dev server terminal visible: a failed speak call logs `Speak tool failed: <reason>` (never the text).

| Step | Expected | Observed / timing |
|---|---|---|
| `pnpm run verify` | All checks pass on Node 24 (`doctor` included) | |
| Page load | Landing view opens directly, no dialog, no microphone prompt, no session started | |

## Script

Run steps 1 to 6 in Greek, then in Hindi, then in one existing language (for example Spanish). Record timing for each: time from **Start practice** to the coach's greeting, and from the end of your turn to the coach's reply. Write what you measured; leave blank what you did not.

### 1. Select a lesson and start

| Expected | Observed / timing |
|---|---|
| Picker lists eight languages. Choosing Greek or Hindi shows native script, a romanization and the English meaning in the lesson preview, with the convention noted | |
| Start practice asks for microphone access only now; the agent view opens with the lesson bar, transcript, card rail and voice dock | |
| The coach greets you in English, names the language and lesson ("Today's ... lesson is ...") and does not ask for a level | |
| Time to first greeting | |

### 2. On-objective exchange

| Expected | Observed / timing |
|---|---|
| The coach states the objective in one English sentence, models one expression with its English meaning, and asks you to say it | |
| Say a card expression. The transcript shows your turn and the card gains "You said it"; expressions the coach spoke show "Coach said it" | |
| After the three tasks, the coach keeps going with one natural opening at a time for each card you have not said yet; it celebrates and mentions "Play the scene" only after you have tried all six cards. Say "let's stop" or "move on" early: it wraps up at once | |
| One question per turn; turns are two or three short sentences | |
| Reading aids are not read aloud. The English part of each turn contains no target-language words; the target expression is heard after the English, on its own, with native pronunciation | |
| The transcript shows the target expression as a separate coach line in native script (once, not twice), and the card gains "Coach said it" | |
| Order: the target expression comes after the coach's English, never before or in the middle. Note any turn where English follows the expression | |

### 3. One correction on a real turn

| Expected | Observed / timing |
|---|---|
| Say something slightly wrong (for example the informal form where the lesson teaches the polite one). The coach acknowledges the meaning and gives at most one correction with a natural alternative and a short English reason | |
| The correction refers to what you said, not to a lesson fixture | |

### 4. Immersion and return to English

| Expected | Observed / timing |
|---|---|
| Ask for immersion. The coach switches to target-language-only practice | |
| Say you do not understand, or ask for English. The coach returns to English at once, translates the last phrase and simplifies it | |

### 5. Unclear speech

| Expected | Observed / timing |
|---|---|
| Mumble or speak a few unrelated sounds. The coach asks you to repeat and does not correct text you did not say | |
| Compare the transcript with what you said and note recognition errors | |

### 6. Ask for a pronunciation score

| Expected | Observed / timing |
|---|---|
| The coach explains briefly that it works from recognized text and cannot assess pronunciation, models the phrase and continues. It gives no score and no level | |

### 7. Lesson switch

| Expected | Observed / timing |
|---|---|
| Use the lesson switcher to choose another lesson. The screen shows "Switching lesson", the old agent stops, a new one starts on the same channel, and the conversation remounts | |
| The new greeting names the new lesson; the cards, lesson bar and coach agree | |
| Language and level cannot be changed mid-session | |
| Ask the coach by voice to change lesson. It tells you to choose it on screen | |
| Time to switch | |
| Failure case: if stop or start fails, an inline alert offers retry and states which lesson is still active | |

### 8. End and recap

| Expected | Observed / timing |
|---|---|
| End conversation stops the agent and shows the recap | |
| Lessons covered, produced expressions and suggested next lesson match the transcript and cards | |
| The strength and up to two improvements quote your real turns word for word; compare each quote with the transcript | |
| An unrecognized or invented quote does not appear | |
| End a session where you said nothing: the recap says there is not enough evidence | |
| Recap time after ending | |

### 9. Microphone denial

| Expected | Observed / timing |
|---|---|
| Block microphone permission in the browser, then Start practice. An inline, visible error appears; no stuck session; retry works after allowing access | |

### 10. Connection failure

| Expected | Observed / timing |
|---|---|
| Start with `NEXT_GEMINI_API_KEY` unset or invalid, or the network off. An inline startup error appears and the page remains usable. A missing key reports `Missing required environment variable: NEXT_GEMINI_API_KEY` from the invite route; a missing public URL reports `... NEXT_PUBLIC_BASE_URL`; the default managed GPT-4.1 mini starts without an OpenAI key; other BYOK model overrides require their provider key | |
| Stop the tunnel mid-session. The coach keeps coaching in English; target expressions are not spoken and the server logs nothing for them (Agora cannot reach the app). Restart the tunnel with the same URL and it recovers | |
| Break the recap request (network off at End). The recap is marked unavailable and the lessons summary still shows | |

### 11. Stop and restart cleanup

| Expected | Observed / timing |
|---|---|
| End a session, then Start again. The microphone indicator turns off after ending; the second session starts cleanly with a new agent and a reset ten-minute timer | |
| Reload mid-session and start again: no leftover agent speaks | |
| Leave a session to the ten-minute limit: it stops itself and keeps the transcript | |

### 12. Interruption

| Expected | Observed / timing |
|---|---|
| Speak over the coach, including while it says a target expression. It stops and listens (Agora VAD; speak lines are sent as interruptable). Interrupted turns stay in the transcript | |

### 13. Greek listening test

Greek is the language flagged in earlier testing. Use the "Greet someone and give your name" lesson, then "Order food and a drink politely". Listen with headphones; ideally a Greek speaker judges.

| Check | Observed |
|---|---|
| Καλημέρα, Γεια σας, Ευχαριστώ, Παρακαλώ sound Greek (stress on the accented syllable, Greek vowels, no English "r" or diphthongs) | |
| No turn has Greek words spoken inside an English sentence | |
| The English coaching voice stays natural English in the same session | |
| Short one-word lines (for example Ναι, Όχι) are still read as Greek, not as English letters | |
| Say each card expression yourself, once correctly and once with an English accent: transcript text is Greek script for clear attempts; note what ARES returns for accented ones | |
| Say a mixed sentence ("My name is ... με λένε Άλεξ"): both parts are transcribed, Greek in Greek script | |
| Scene round: every character line is Greek and the coach adds no English unless you ask for help | |
| Start a scene and ask "what does that mean?": one short English hint, then a Greek line | |
| Repeat one lesson with `NEXT_LLM_PROVIDER` set to each of `gemini`, `openai`, `anthropic`, `xai` (restart the dev server each time): note for each whether every Greek expression was spoken through `speak` (separate transcript line) and whether any Greek leaked into the English reply | |

## Add a language in 5 minutes

The point to show: adding a language touches data only. Greek and Hindi were added this way.

1. In `lib/curriculum/`, copy a pack (for example `el.ts`) to a new file and write the content for the four lessons: six terms, one grammar point, a four-line dialogue and two error fixtures per lesson. Set `id`, `name`, `nativeName`, `recognitionLocale` (from Agora's ARES language table) and `framework`; for a non-Latin script also declare `readingAid` and a `reading` on every term.
2. In `lib/lessons.ts`, import it and add it to `PRACTICE_LANGUAGES`. This is the only registry line.
3. Run `pnpm run verify:curriculum`, then `pnpm run dev`. The language appears in the picker, with lessons, cards, prompt, greeting and request validation, and no component or route changed. The same script fails if a component or route hard-codes a language name or id.

Two places touched: `lib/curriculum/<code>.ts` and `lib/lessons.ts`. Then note the framework and review items in `docs/curriculum-sources.md`.

| Expected | Observed / timing |
|---|---|
| New language shows in the picker and its lessons render with the right `lang` attribute | |
| `verify:curriculum` passes | |
| Live: ARES recognizes the new language and Gemini TTS speaks its `speak` lines natively (not verified for any language) | |
