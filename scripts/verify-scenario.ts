import { DISPLAY_LANGUAGES } from '../lib/lessons';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GeminiLive, GeminiLiveModels } from 'agora-agents';
import { getScenarioConfig, getScenarioPrompt } from '../lib/agent-config';
import { getScenarioTools } from '../lib/agent-tools';
import { getScenarioPresentation } from '../lib/presentation';
import { DEFAULT_SELECTION, PRACTICE_LANGUAGES, getLesson, getLessonContext, getPracticeLanguage, type LessonSelection } from '../lib/lessons';
import { RUNTIME_PROFILE, resolveGeminiVoice } from '../lib/runtime-profile';

const config = getScenarioConfig();
const presentation = getScenarioPresentation();
if (config.id !== '06-speaking-coach') throw new Error(`Expected 06-speaking-coach, got ${config.id}`);
for (const field of ['role', 'workflow', 'guardrails', 'greeting'] as const) assert.ok(config[field], `Missing ${field}`);
assert.deepEqual(getScenarioTools(), [], 'The coach must not register business actions.');
assert.equal(presentation.id, config.id, 'Presentation and Agent must identify the same demo.');
assert.equal(getScenarioPrompt(), getScenarioPrompt(DEFAULT_SELECTION));

// Coaching behavior retained from earlier versions, now curriculum-driven.
const prompt = getScenarioPrompt();
for (const rule of [
  /English-speaking learners/,
  /state the lesson objective/,
  /Model one target expression at a time/,
  /ask the learner to say it or use it/,
  /three learner tasks are the spine of the lesson: work through them in order/,
  /Only when the learner has tried all six expressions, celebrate warmly out loud in English/,
  /press "Play the scene" on screen/,
  /Only celebrate things the learner actually said/,
  /choose the next lesson on screen/,
  /Stay on this lesson\. Do not teach other lessons/,
  /change lesson, level or language, tell them to choose it on screen/,
  /English for instructions, explanations, encouragement, corrections and transitions by default/,
  /-only practice only after an explicit request for immersion/,
  /asks for English or says they do not understand, return to English immediately/,
  /Ask one question per turn/,
  /at most one correction, only for what the learner actually said/,
  /If recognition is unclear, ask the learner to repeat instead of correcting/,
  /Do not score or assess pronunciation, accent or fluency/,
  /never assign the learner a CEFR, ACTFL, JLPT, TOPIK or any other level/,
  /fixtures are teaching examples, never things the learner said/,
  /not enough evidence for personal feedback/,
  /conversation-only/,
  /Common-error fixtures \(teaching examples ONLY/,
]) assert.match(prompt, rule);
// Patience and game-master rules (practice), and the scene round.
for (const rule of [
  /never move on in frustration and never tell them they failed/,
  /offer it in smaller pieces, remind them it is on the card on screen, and invite another try, as many times as the learner wants/,
  /If the learner wants to move on, move on/,
  /Not understanding the learner is your cue to help, not an error by the learner/,
  /state the lesson objective and the three learner tasks in one short English sentence/,
  /Do not celebrate each word out loud, and never state counts, stars, cards, points or that something was "collected"/,
  /invite at most once per expression and never insist/,
  /Being understood is the signal: if you understood the learner's phrase, treat it as said; if you did not, help the learner try again\. Never rate how it sounded/,
]) assert.match(prompt, rule);
// No instruction anywhere tells the coach to announce progress.
const announce = /\b(?:announce|tell the learner|say|report|state) (?:how many|the (?:number|count|score)|their (?:score|stars|points))|count (?:the )?(?:cards|stars|words) (?:aloud|out loud)|celebrate each (?:word|card)(?! out loud,)/i;
for (const selection of PRACTICE_LANGUAGES.map((pack) => ({ ...DEFAULT_SELECTION, language: pack.id } as LessonSelection))) {
  for (const mode of ['practice', 'scene'] as const) assert.doesNotMatch(getScenarioPrompt(selection, mode), announce, `${selection.language}/${mode}: no instruction to announce counts`);
}
for (const pack of PRACTICE_LANGUAGES) {
  for (const lessonId of ['greetings', 'where-you-live', 'ordering', 'asking-for-help'] as const) {
    const selection = { language: pack.id, level: 'beginner', lessonId } as LessonSelection;
    const scene = getScenarioPrompt(selection, 'scene');
    const sceneConfig = getScenarioConfig(selection, 'scene');
    const lesson = getLesson(selection);
    for (const rule of [
      /Stay in character for the whole scene/,
      /no teaching commentary, no corrections during the scene and no English explanations/,
      /explicitly asks for help, asks for English or says they do not understand, give one brief English hint/,
      /straight back into the scene in character/,
      /repeat or rephrase your line more simply, as often as needed/,
      /perform the three learner tasks in order/,
      /Do not celebrate individual words or lines/,
      /step out of character once: celebrate warmly in English/,
      /at most one correction, only for something the learner actually said/,
      /return to practice or/,
      /Being understood is the signal/,
      /Do not score or assess pronunciation, accent or fluency/,
      /never assign the learner a CEFR, ACTFL, JLPT, TOPIK or any other level/,
      /fixtures are teaching examples, never things the learner said/,
    ]) assert.match(scene, rule, `${pack.id}/${lessonId} scene`);
    assert.ok(scene.includes(`You play ${lesson.role}.`) && scene.includes(getLessonContext(selection)), `${pack.id}/${lessonId}: scene plays the lesson role with this lesson's material`);
    assert.doesNotMatch(scene, /Game master|Play the scene|celebrate each word/, 'Scene prompt has no practice game-master rules');
    assert.ok(sceneConfig.greeting.startsWith("Let's play the scene! I'll play ") && sceneConfig.greeting.includes(lesson.role) && sceneConfig.greeting.endsWith(lesson.dialogue[0].text), 'Scene greeting sets the scene, names the role, then the first in-character line');
    assert.notEqual(scene, getScenarioPrompt(selection, 'practice'));
    assert.notEqual(sceneConfig.greeting, getScenarioConfig(selection).greeting);
    assert.equal(getScenarioPrompt(selection), getScenarioPrompt(selection, 'practice'), 'practice is the default mode');
  }
}
assert.doesNotMatch(prompt, /beginner, intermediate or advanced|Phrasebook|topic tabs|Business time zone|Reference calendar|caller/i, 'Retired level-asking, phrasebook and business-date content is gone');
assert.doesNotMatch(config.greeting, /beginner|intermediate|advanced/i);
assert.ok(!fs.existsSync('lib/prompt-context.ts') || !/getConversationContext|CONVERSATION_RULES/.test(fs.readFileSync('lib/prompt-context.ts', 'utf8')), 'Unused business prompt context was trimmed');

// Runtime profile matches the installed SDK; vendor serialization per language.
assert.equal(RUNTIME_PROFILE.mllm.model, GeminiLiveModels.Live4, 'runtime-profile model must equal GeminiLiveModels.Live4 (requires SDK 2.16.1+)');
assert.doesNotMatch(fs.readFileSync('lib/runtime-profile.ts', 'utf8'), /from 'agora-agents'/, 'Client components import runtime-profile; keep the server SDK out of it.');
// Voice: pack voice first, then the shared default (blank pack voice falls back).
assert.equal(RUNTIME_PROFILE.mllm.voice, 'Aoede', 'Default voice unchanged');
assert.equal(resolveGeminiVoice(), 'Aoede');
assert.equal(resolveGeminiVoice('Kore'), 'Kore');
assert.equal(resolveGeminiVoice(' Kore '), 'Kore');
assert.equal(resolveGeminiVoice('  '), 'Aoede');
// language_codes: BCP-47 codes from Google's Live API language table (bare language, or pt-BR for Brazilian Portuguese).
const DOCUMENTED_CODES: Record<string, string> = { es: 'es', fr: 'fr', de: 'de', pt: 'pt-BR', ja: 'ja', ko: 'ko', el: 'el', hi: 'hi', zh: 'zh' };
for (const pack of PRACTICE_LANGUAGES) assert.equal(pack.geminiCode, DOCUMENTED_CODES[pack.id], `${pack.id}: geminiCode must be the documented Live API code`);
for (const pack of PRACTICE_LANGUAGES) {
  const selection = { ...DEFAULT_SELECTION, language: pack.id } as LessonSelection;
  const mllm = new GeminiLive({
    apiKey: 'synthetic-key',
    model: RUNTIME_PROFILE.mllm.model,
    voice: resolveGeminiVoice(getPracticeLanguage(pack.id).voice),
    instructions: getScenarioPrompt(selection),
    greetingMessage: getScenarioConfig(selection).greeting,
    languageCodes: ['en', getPracticeLanguage(pack.id).geminiCode],
    transcribeUser: true,
    transcribeAgent: true,
  }).toConfig();
  assert.equal(mllm.vendor, 'gemini');
  assert.ok(!('thinking_level' in (mllm.params ?? {})), 'No thinking budget requested');
  assert.deepEqual(mllm.params?.language_codes, ['en', pack.geminiCode]);
  assert.equal(mllm.params?.voice, RUNTIME_PROFILE.mllm.voice);
  assert.ok(String(mllm.params?.instructions).includes(`${pack.name} speaking coach`));
  assert.ok(String(mllm.greeting_message).includes(pack.name));
}

assert.equal(presentation.name, 'Multilingual Speaking Coach');
assert.ok(presentation.builtWith.includes('Gemini Live'));
for (const { name } of DISPLAY_LANGUAGES) assert.ok(presentation.summary.includes(name), 'Summary lists ' + name);
assert.match(presentation.boundaryShort, /No pronunciation scores/);
for (const { path } of presentation.developer.extensionPoints) assert.ok(fs.existsSync(path), 'Extension point must exist: ' + path);
assert.doesNotMatch(JSON.stringify([config, presentation]), /it-support|troubleshoot|printer|needs-human|Deepgram|MiniMax|translator/i);
console.log(`Scenario config, coaching rules and Gemini Live serialization passed: ${config.id}`);
