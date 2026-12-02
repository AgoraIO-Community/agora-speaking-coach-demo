# Demo walkthrough

A script for a live end-to-end run of the Multilingual Speaking Coach.

The "Expected" column is what the code and prompt are designed to do, not a recorded observation. Earlier live sessions confirmed session start, the greeting, turn-taking and the name greeting; the remaining steps, and the later prompt and matching changes, still need a recorded run. Fill in "Observed / timing" as you go and record failures as they happen. Do not copy the expected text into the observed field.

## Prerequisites

- Node.js 24 and pnpm 9.15.9. `pnpm run doctor` fails on any other Node release.
- An Agora project with Conversational AI enabled, with its App ID and App Certificate.
- A Google AI Studio API key from <https://aistudio.google.com/apikey>.
- A browser with a working microphone, on localhost or HTTPS.
- Optional: a speaker of Greek, Hindi and one more language to judge the coach's output. The lesson content has not been reviewed by a native speaker ([flagged items](curriculum-sources.md#items-flagged-for-native-speaker-review)).

## Setup

```bash
pnpm install --frozen-lockfile
[ -f .env.local ] || cp env.local.example .env.local
# Set NEXT_PUBLIC_AGORA_APP_ID, NEXT_AGORA_APP_CERTIFICATE, NEXT_GEMINI_API_KEY
pnpm run verify
pnpm run dev
```

With the Agora CLI, `agora init` writes the Agora credentials into `.env.local`; add `NEXT_GEMINI_API_KEY` yourself. Open <http://localhost:3000>.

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
| Reading aids are not read aloud; target expressions are said as their own phrase with native pronunciation, not spliced into English sentences | |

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
| Start with `NEXT_GEMINI_API_KEY` unset or invalid, or the network off. An inline startup error appears and the page remains usable. A missing key reports `Missing required environment variable: NEXT_GEMINI_API_KEY` from the invite route | |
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
| Speak over the coach. It stops and listens (server voice activity detection). Interrupted turns stay in the transcript | |

## Add a language in 5 minutes

The point to show: adding a language touches data only. Greek and Hindi were added this way.

1. In `lib/curriculum/`, copy a pack (for example `el.ts`) to a new file and write the content for the four lessons: six terms, one grammar point, a four-line dialogue and two error fixtures per lesson. Set `id`, `name`, `nativeName`, `geminiCode` and `framework`; for a non-Latin script also declare `readingAid` and a `reading` on every term.
2. In `lib/lessons.ts`, import it and add it to `PRACTICE_LANGUAGES`. This is the only registry line.
3. Run `pnpm run verify:curriculum`, then `pnpm run dev`. The language appears in the picker, with lessons, cards, prompt, greeting and request validation, and no component or route changed. The same script fails if a component or route hard-codes a language name or id.

Two places touched: `lib/curriculum/<code>.ts` and `lib/lessons.ts`. Then note the framework and review items in `docs/curriculum-sources.md`.

| Expected | Observed / timing |
|---|---|
| New language shows in the picker and its lessons render with the right `lang` attribute | |
| `verify:curriculum` passes | |
| Live: the new language works on Gemini Live through Agora (not verified for any language) | |
