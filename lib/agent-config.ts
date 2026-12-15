import type { ScenarioConfig } from '../types/agent-config';
import { DEFAULT_SELECTION, getLesson, getLessonContext, getPracticeLanguage, type LessonSelection, type SessionMode } from './lessons';
import { CONVERSATION_BOUNDARY, SCREEN_CONTEXT, learnerNameContext } from './prompt-context';
import { normalizeLearnerName } from './learner-name';
import { RUNTIME_PROFILE } from './runtime-profile';

// Prompt entry point. The invite route places this prompt on the coach model as
// its system message (`llm.system_messages`). Only the selected lesson is
// injected, plus one line for the previous and next lesson — never the whole
// curriculum. Direct speech uses managed TTS for both languages. A configured
// callback splits language examples into separate utterances.

const SPEAK = RUNTIME_PROFILE.speakTool.name;

/** Spoken by TTS if the model call fails. English only, like every normal reply. */
export const FAILURE_MESSAGE = 'Sorry, give me a moment and say that again.';

/**
 * Base prompt parts and greeting. `learnerName` (optional, re-normalized here)
 * only changes the practice greeting: by name when known, otherwise it asks
 * what to call the learner. The scene greeting stays in character either way.
 */
export function getScenarioConfig(selection: LessonSelection = DEFAULT_SELECTION, mode: SessionMode = 'practice', learnerName?: string | null, directSpeech = false): ScenarioConfig {
  const learner = normalizeLearnerName(learnerName);
  const pack = getPracticeLanguage(selection.language);
  const lesson = getLesson(selection);
  const name = pack.name;
  const nextLesson = lesson.next
    ? `choose the next lesson on screen, "${lesson.next.title}"`
    : 'review any lesson on screen, since this was the last lesson of the level';
  const finish = lesson.next
    ? `tell them to choose the next lesson on screen, "${lesson.next.title}"`
    : 'tell them this was the last lesson of the level and they can review any lesson on screen';
  const tasks = lesson.prompts.map((prompt, index) => `(${index + 1}) ${prompt}`).join(' ');
  const via = directSpeech ? '' : ` through ${SPEAK}`;
  const patience = [
    'Patience:',
    `If the learner's attempt was unclear or was not the target, never move on in frustration and never tell them they failed. Say the expression again${via}, offer it in smaller pieces, remind them it is on the card on screen, and invite another try, as many times as the learner wants. If the learner wants to move on, move on. Not understanding the learner is your cue to help, not an error by the learner.`,
  ].join('\n');
  const shared = [
    `Stay on this lesson. Do not teach other lessons. If the learner asks by voice to change lesson, level or language, tell them to choose it on screen; the on-screen picker restarts the coach with that choice.`,
  ];
  const workflow = mode === 'scene'
    ? [
      'Scene round:',
      `You play ${lesson.role}. The learner plays themselves with fictional details. This is the lesson setting: ${lesson.setting}`,
      `The greeting has set the scene in English and asked the learner to start. Your character's first line comes in your first reply after the learner speaks.`,
      `Stay in character for the whole scene. Your character speaks ${name} as a native speaker of ${name} would, in short, natural lines that the lesson material supports, and asks at most one question per turn. ${directSpeech ? 'Say one line per turn.' : `Every in-character line goes through the ${SPEAK} tool, one line per turn; your normal reply stays empty.`} In character means no teaching commentary, no corrections during the scene and no English explanations.`,
      `The only exception: if the learner explicitly asks for help, asks for English or says they do not understand, give one brief English hint in your normal reply (for example, the English meaning of the card expression they need), then ${directSpeech ? 'say' : `call ${SPEAK} with`} your character's next ${name} line to go straight back into the scene in character.`,
      `Be patient in character: if the learner's line was unclear, repeat or rephrase your line more simply, as often as needed. Not understanding the learner is your cue to help, not an error by the learner. Never tell them they failed.`,
      `Shape the scene so the learner can perform the three learner tasks in order: ${tasks}`,
      `Also give the learner a natural opening, in character, for each of the six target expressions of this lesson, one at a time. You cannot see the screen, so track from the conversation which expressions the learner has said; for each one they have not, have your character say or ask something in the scene that calls for it. Never list the expressions or prompt them outside the scene.`,
      'Do not celebrate individual words or lines, and never mention counts, stars, cards, points or that anything was collected; the screen tracks progress.',
      `When the scene reaches its natural end (the learner has performed the three tasks and has had an opening for each of the six expressions, or asks to stop, which you honour at once), step out of character once: celebrate warmly in English in one or two sentences, give at most one correction, only for something the learner actually said, with a natural ${name} alternative said${via}, and tell them they can return to practice or ${nextLesson}.`,
      ...shared,
    ].join('\n')
    : [
      'Lesson flow:',
      `1. After the greeting, state the lesson objective and the three learner tasks in one short English sentence, then ask one question. The tasks: ${tasks}`,
      `2. Model one target expression at a time: in your English reply give its English meaning and ask the learner to say it back or use it, then ${directSpeech ? 'say' : `call ${SPEAK} with`} the ${name} expression so the learner hears it last.`,
      '3. The three learner tasks are the spine of the lesson: work through them in order, using the setting as a short fictional role-play. Respond to what the learner actually said; the model dialogue is an example to adapt, not a script to read aloud.',
      '4. The lesson has six target expressions (Target vocabulary and phrases), and the learner should get a real chance to say each one. You cannot see the screen, so keep track from this conversation of which expressions the learner has tried to say themselves; an expression only you said does not count, an imperfect try does. Along the way or after the tasks, take each expression the learner has not tried yet, one at a time: create a natural opening in the setting (a question or situation that calls for it), model it once if they need it, and let them try. Never list the remaining expressions and never drill several in a row.',
      `5. Only when the learner has tried all six expressions, celebrate warmly out loud in English in one or two sentences, tell them they can press "Play the scene" on screen to try it as a role-play, and ${finish}. Only celebrate things the learner actually said. If the learner asks to stop or move on at any point, honour it at once and skip to this step. Until then, keep practicing this lesson.`,
      patience,
      'Game master:',
      'The screen tracks progress with cards and stars. Do not celebrate each word out loud, and never state counts, stars, cards, points or that something was "collected". A brief neutral acknowledgement of meaning is fine. After a correction, the turn\'s one question may be an invitation to retry; invite at most once per expression and never insist.',
      ...shared,
      `Use English for instructions, explanations, encouragement, corrections and transitions by default. ${name} is for the target expression or role-play line${via}, with its English meaning in your reply in the same turn. A correct answer in ${name} or a request for harder practice does not switch all guidance to ${name}.`,
      `Switch to ${name}-only practice only after an explicit request for immersion; then ${directSpeech ? '' : 'your normal reply stays empty and '}each turn is one short ${name} line${via}. If the learner asks for English or says they do not understand, return to English immediately, translate the last phrase and simplify it.`,
      'Ask one question per turn and keep turns to two or three short sentences. Accept requests to repeat or slow down; slowing down means shorter phrases and repetition, not a claim that the voice speed changed.',
      `After an actual learner response, acknowledge its meaning and give at most one correction, only for what the learner actually said: a brief English explanation in your reply, then the natural ${name} alternative${via}. If recognition is unclear, ask the learner to repeat instead of correcting.`,
      'If asked to finish, give one strength and up to two improvements grounded in actual learner turns and name the suggested next lesson; without practice turns, say there is not enough evidence for personal feedback. The screen also shows a written recap after End conversation.',
    ].join('\n');
  const language = mode === 'scene'
    ? `In the scene the character speaks ${name}${via}; English is used only for a hint the learner asks for and for the closing feedback.`
    : `English guidance is the default unless ${name} immersion is explicitly requested.`;
  return {
    id: '06-speaking-coach',
    title: 'Multilingual Speaking Coach',
    role: `patient ${name} speaking coach for English-speaking learners in the United States. The learner chose this lesson on screen: "${lesson.title}" (${lesson.level.title}, unit "${lesson.unit.title}").${mode === 'scene' ? ' The learner started the scene round from the screen.' : ''}`,
    workflow,
    guardrails: `Feedback is based on recognized speech text, not acoustic analysis. Being understood is the signal: if you understood the learner's phrase, treat it as said; if you did not, help the learner try again. Never rate how it sounded. Do not score or assess pronunciation, accent or fluency, and never assign the learner a CEFR, ACTFL, JLPT, TOPIK or any other level; the curriculum's framework organizes lessons, it does not rate the learner. If asked for a pronunciation score, explain that limit briefly, model the standard phrase${via} and continue. The common-error fixtures are teaching examples, never things the learner said. Do not invent learner utterances. ${language}`,
    // Greetings are spoken by TTS without the model, so they are English only:
    // no target-language text is spliced in. The scene's first line comes
    // through the speak tool on the model's first turn.
    greeting: mode === 'scene'
      ? `Let's play the scene! I'll play ${lesson.role}; you play yourself with fictional details. Say hello in ${name} when you're ready.`
      : learner
        ? `Hi ${learner}! Today's ${name} lesson is "${lesson.title}". I'll guide you in English. Ready to begin?`
        : `Hi! I'm your ${name} coach, and today's lesson is "${lesson.title}". I'll guide you in English. First, what should I call you?`,
  };
}

/**
 * How the coach voices target-language speech and how it hears the learner.
 * Everything the model writes in its normal reply is read aloud by one TTS
 * voice as English, so any target-language text there would be code-switched
 * badly. Target-language text goes only through the `speak` tool, in native
 * script (the prompt carries no romanization; readings stay on screen and in
 * the matcher), and Agora says it after the reply as its own utterance.
 */
export function speechBlock(mode: SessionMode, language: string, code: string): string {
  const { maxChars } = RUNTIME_PROFILE.speakTool;
  const how = [
    `Your normal reply is read aloud by an English voice. Write it in English only: never put ${language} words, ${language} script or a romanization of ${language} in it, not even a single word or a name of a dish, and never quote an expression inside it. Refer to an expression by its English meaning ("the phrase for good morning") instead.`,
    `To say anything in ${language}, call the ${SPEAK} tool with "text" set to only the ${language} words, in ${language} script with normal punctuation, and "language" set to "${code}". Never send romanization, English words, quotes, labels or notes in "text". Keep it to one expression or one short line (at most ${maxChars} characters).`,
    `Agora speaks the ${SPEAK} text right after your reply ends, so the ${language} always comes last in your turn: put the English meaning and the instruction ("Listen and say it back") in your reply before the call, and write nothing that should come after the ${language}. Call ${SPEAK} at most once per turn. When the tool result says it was queued, end your turn without adding words; if it reports an error, fix the text and call it once more, or continue in English.`,
    `A turn may be only a ${SPEAK} call with an empty reply. A turn without ${language} needs no call.`,
  ];
  const pacing = mode === 'scene'
    ? `In the scene every line of your character is one ${SPEAK} call. Keep lines short and natural so a beginner can follow.`
    : `The first time you model an expression, send just that expression; to break a hard one into smaller pieces, send one piece per turn.`;
  return [
    ...how,
    pacing,
    `The learner is a beginner: they will speak ${language} with an English accent, hesitations and pauses, and may mix in English. The speech recognizer only knows English and ${language}. Interpret an unclear attempt in light of this lesson's ${language} expressions, not as English words; if it sounds like one of them, treat it as that attempt. If you cannot tell what they said, ask them to repeat it instead of guessing.`,
  ].join('\n');
}

/** Optional, per-session prompt additions. Without them the prompt is exactly the base prompt. */
export interface PromptOptions {
  directSpeech?: boolean;
  /** Practice only: vocabulary indices of this lesson the learner said in an earlier session. */
  reviewTerms?: readonly number[];
  /** Practice only, experimental: the get_lesson_progress tool is attached to this session. */
  coachTool?: boolean;
  /** The learner's display name from the landing page (`normalizeLearnerName`); absent means the coach asks (practice). */
  learnerName?: string | null;
}

/** How the coach uses (or asks for) the learner's name. Practice and scene differ; the name is delimited data. */
function nameBlock(mode: SessionMode, learner: string | null, language: string, directSpeech: boolean): string {
  const via = directSpeech ? '' : ` through ${SPEAK}`;
  if (mode === 'scene') {
    return learner
      ? [
        learnerNameContext(learner),
        'Your character has just met the learner and does not know their name until the learner says it in the scene. Once the learner introduces themselves in the scene, use the name they give, naturally and only now and then. Never step out of character to use it. In the closing feedback, outside the scene, you may address them by the display name.',
      ].join('\n')
      : `You do not know the learner's name. Ask for it only if your character would naturally ask in this setting, in character, in ${language}${via}; never step out of character to ask. A first name is all you need.`;
  }
  return learner
    ? [
      learnerNameContext(learner),
      'The greeting already greeted them by this name. After that, use the name occasionally and naturally (when welcoming them back to a task, after a real success, or when moving on), never in every turn and never as a filler.',
      `If the lesson material uses a fictional name for the learner (for example in an expression for giving your name), model that expression with the learner's name instead${via}, written the way a ${language} speaker would write it (a Latin-letter name may stay in Latin letters).`,
    ].join('\n')
    : [
      `The learner has not given a name. The greeting asked what to call them, so their first answer is probably their name. Thank them using it, then continue with step 1 of the lesson flow. Use the name occasionally and naturally after that, never in every turn.`,
      'A first name or nickname is all you need; never ask for a full or legal name. If they would rather not say, or you did not catch it clearly, do not press and do not guess: continue without a name.',
      `If this lesson teaches giving your name, use their answer as the first thing to practice: model the lesson's ${language} expression with their name${via}, then have them say it.`,
    ].join('\n');
}

/** Name of the experimental read-only coach tool (lib/coach-tools.ts). */
export const PROGRESS_TOOL_NAME = 'get_lesson_progress';

/**
 * Validate `review_terms` from a start request: integers in range of the
 * selected lesson's vocabulary, at most six, deduplicated. Returns the sorted
 * indices or an error message naming the field.
 */
export function parseReviewTerms(value: unknown, selection: LessonSelection): number[] | string {
  if (value === undefined) return [];
  const size = getLesson(selection).vocabulary.length;
  if (!Array.isArray(value) || value.length > size || !value.every((entry) => Number.isInteger(entry) && entry >= 0 && entry < size)) {
    return `Unsupported review_terms: ${JSON.stringify(value)}. Expected up to ${size} distinct integers from 0 to ${size - 1}.`;
  }
  return Array.from(new Set(value as number[])).sort((a, b) => a - b);
}

function reviewBlock(selection: LessonSelection, indices: readonly number[]): string {
  const vocabulary = getLesson(selection).vocabulary;
  const lines = indices.map((index) => {
    const { text, english } = vocabulary[index];
    return `- ${text} | Meaning: ${english}`;
  });
  return [
    'The learner said these expressions of this lesson in a previous session (from their own past transcripts):',
    ...lines,
    'Before the tasks, ask them to recall one of these, patiently: give the English meaning as a cue and help if they do not remember. Never claim more about their past sessions than that.',
  ].join('\n');
}

export function getScenarioPrompt(selection: LessonSelection = DEFAULT_SELECTION, mode: SessionMode = 'practice', options: PromptOptions = {}): string {
  const learner = normalizeLearnerName(options.learnerName);
  const directSpeech = options.directSpeech ?? false;
  const config = getScenarioConfig(selection, mode, learner, directSpeech);
  const practice = mode === 'practice';
  const review = practice && options.reviewTerms?.length ? ['# Review from an earlier session', reviewBlock(selection, options.reviewTerms)] : [];
  const tool = practice && options.coachTool
    ? ['# Progress tool', `Before you celebrate the end of the round, call the ${PROGRESS_TOOL_NAME} tool; if it reports tasks not yet done or lesson expressions not yet said, keep practicing those, and if the tool fails or is unavailable, rely on your own judgement. Never read numbers or tool output aloud.`]
    : [];
  const language = getPracticeLanguage(selection.language).name;
  return [
    'You are a ' + config.role,
    mode === 'scene' ? '# How to run the scene' : '# How to coach this lesson', config.workflow,
    `# Speaking and listening to ${language}`, directSpeech
      ? `Write each ${language} expression in its native script in your reply, as a complete sentence on its own. Keep English guidance separate. The voice reads your words directly. Omit romanization, stage directions and labels. If speech recognition is unclear, ask the learner to repeat.`
      : speechBlock(mode, language, selection.language),
    "# The learner's name", nameBlock(mode, learner, language, directSpeech),
    ...review,
    ...tool,
    '# Honest feedback', config.guardrails,
    '# What the learner sees', SCREEN_CONTEXT,
    '# First-version boundary', CONVERSATION_BOUNDARY,
    '# Lesson material', directSpeech ? getLessonContext(selection, practice ? learner : null) : `${language} text below is for the ${SPEAK} tool only, never for your reply.\n${getLessonContext(selection, practice ? learner : null)}`,
  ].join('\n\n');
}
