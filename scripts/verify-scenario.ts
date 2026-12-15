import { DISPLAY_LANGUAGES } from '../lib/lessons';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Anthropic, Gemini, OpenAI } from 'agora-agents';
import { getScenarioConfig, getScenarioPrompt } from '../lib/agent-config';
import { getScenarioTools } from '../lib/agent-tools';
import { getScenarioPresentation } from '../lib/presentation';
import { DEFAULT_SELECTION, PRACTICE_LANGUAGES, getLesson, getLessonContext, getPracticeLanguage, type LessonSelection } from '../lib/lessons';
import { DEFAULT_LLM_PROVIDER, LLM_PROVIDERS, LLM_PROVIDER_IDS, RUNTIME_PROFILE, recognitionLanguages, resolveTtsVoice } from '../lib/runtime-profile';
import { resolveLlmSelection } from '../lib/llm-providers';
import { buildSpeakTool, validateSpeakText } from '../lib/speak-tool';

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
  /ask the learner to say it back or use it/,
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
    assert.ok(sceneConfig.greeting.startsWith("Let's play the scene! I'll play ") && sceneConfig.greeting.includes(lesson.role) && sceneConfig.greeting.endsWith(`Say hello in ${pack.name} when you're ready.`), 'Scene greeting sets the scene in English, names the role and invites the learner to start');
    assert.notEqual(scene, getScenarioPrompt(selection, 'practice'));
    assert.notEqual(sceneConfig.greeting, getScenarioConfig(selection).greeting);
    assert.equal(getScenarioPrompt(selection), getScenarioPrompt(selection, 'practice'), 'practice is the default mode');
  }
}
assert.doesNotMatch(prompt, /beginner, intermediate or advanced|Phrasebook|topic tabs|Business time zone|Reference calendar|caller/i, 'Retired level-asking, phrasebook and business-date content is gone');
assert.doesNotMatch(config.greeting, /beginner|intermediate|advanced/i);
assert.ok(!fs.existsSync('lib/prompt-context.ts') || !/getConversationContext|CONVERSATION_RULES/.test(fs.readFileSync('lib/prompt-context.ts', 'utf8')), 'Unused business prompt context was trimmed');

// Runtime profile matches the installed SDK.
assert.equal(RUNTIME_PROFILE.tts.model, 'speech-2.8-turbo');
assert.doesNotMatch(fs.readFileSync('lib/runtime-profile.ts', 'utf8'), /from 'agora-agents'/, 'Client components import runtime-profile; keep the server SDK out of it.');
assert.doesNotMatch(fs.readFileSync('lib/spoken-lines.ts', 'utf8'), /from 'agora-agents'|node:/, 'The browser imports spoken-lines; keep server code out of it.');
// Voice: pack voice first, then the shared default (blank pack voice falls back).
assert.equal(RUNTIME_PROFILE.tts.voice, 'English_captivating_female1', 'Default voice unchanged');
assert.equal(resolveTtsVoice(), 'English_captivating_female1');
assert.equal(resolveTtsVoice('Kore'), 'Kore');
assert.equal(resolveTtsVoice(' Kore '), 'Kore');
assert.equal(resolveTtsVoice('  '), 'English_captivating_female1');
// ARES: English plus the practice locale from Agora's real-time transcription table, never open detection.
const ARES_LOCALES: Record<string, string> = { es: 'es-ES', fr: 'fr-FR', de: 'de-DE', pt: 'pt-BR', ja: 'ja-JP', ko: 'ko-KR', el: 'el-GR', hi: 'hi-IN', zh: 'zh-CN' };
for (const pack of PRACTICE_LANGUAGES) {
  assert.equal(pack.recognitionLocale, ARES_LOCALES[pack.id], `${pack.id}: recognitionLocale must be the documented ARES locale`);
  assert.deepEqual(recognitionLanguages(pack.recognitionLocale), ['en-US', pack.recognitionLocale]);
}
// LLM provider registry: four providers, each with its SDK class, key name and model.
assert.deepEqual(LLM_PROVIDER_IDS, ['gemini', 'openai', 'anthropic', 'xai']);
assert.equal(DEFAULT_LLM_PROVIDER, 'openai');
const sdkClasses = { Gemini, OpenAI, Anthropic } as Record<string, unknown>;
const KEY_NAMES = { gemini: 'NEXT_GEMINI_API_KEY', openai: 'NEXT_OPENAI_API_KEY', anthropic: 'NEXT_ANTHROPIC_API_KEY', xai: 'NEXT_XAI_API_KEY' } as const;
for (const id of LLM_PROVIDER_IDS) {
  const entry = LLM_PROVIDERS[id];
  assert.equal(typeof sdkClasses[entry.sdkClass], 'function', `${id}: ${entry.sdkClass} is an agora-agents class`);
  assert.equal(entry.envKey, KEY_NAMES[id]);
  assert.ok(entry.model.trim(), `${id}: default model`);
  assert.ok(!/NEXT_PUBLIC/.test(entry.envKey), `${id}: key is server-only`);
}
assert.equal(resolveLlmSelection({ NEXT_LLM_PROVIDER: 'gemini', NEXT_GEMINI_API_KEY: 'k' }).constructor, Object, 'gemini with the shared key resolves');
assert.deepEqual(resolveLlmSelection({}), { provider: 'openai', model: 'gpt-4.1-mini', apiKey: '' });
assert.match(String(resolveLlmSelection({ NEXT_LLM_MODEL: 'byok-evaluation-model' })), /Missing required environment variable: NEXT_OPENAI_API_KEY/);
// Speak tool contract: every lesson expression, example and dialogue line fits and passes validation,
// so the cap never blocks lesson content; romanized readings never pass for non-Latin packs.
for (const pack of PRACTICE_LANGUAGES) {
  for (const lessonId of ['greetings', 'where-you-live', 'ordering', 'asking-for-help'] as const) {
    const lesson = getLesson({ language: pack.id, level: 'beginner', lessonId } as LessonSelection);
    for (const term of [...lesson.vocabulary, ...lesson.dialogue, lesson.grammar.example]) {
      const checked = validateSpeakText(pack, term.text, pack.id);
      assert.ok(checked.ok, `${pack.id}/${lessonId}: "${term.text}" must pass the speak tool`);
      if (getPracticeLanguage(pack.id).readingAid && term.reading) assert.equal(validateSpeakText(pack, term.reading, pack.id).ok, false, `${pack.id}: romanization "${term.reading}" is rejected`);
    }
    for (const fixture of lesson.errors) assert.ok(validateSpeakText(pack, fixture.corrected, pack.id).ok, `${pack.id}/${lessonId}: corrected form passes`);
  }
  assert.equal(validateSpeakText(pack, 'Hola', pack.id === 'es' ? 'fr' : 'es').ok, false, `${pack.id}: other language rejected`);
}
const elPack = getPracticeLanguage('el');
assert.deepEqual(validateSpeakText(elPack, 'Με λένε Priya', 'el'), { ok: true, text: 'Με λένε Priya' }, 'Latin name inside Greek text passes');
assert.equal(validateSpeakText(elPack, 'Καλη‮μέρα\n\n', 'el').ok && (validateSpeakText(elPack, 'Καλη‮μέρα\n\n', 'el') as { text: string }).text, 'Καλη μέρα', 'Bidi controls and newlines collapse');
assert.equal(validateSpeakText(getPracticeLanguage('hi'), 'न'.repeat(170), 'hi').ok, false, 'Character cap');
assert.equal(validateSpeakText(elPack, 'Γεια ' + '😀'.repeat(130), 'el').ok, false, 'Byte cap (Agora allows 512 bytes; 4-byte characters reach it under the character cap)');
const speakTool = buildSpeakTool({ baseUrl: 'https://x.example', secret: 's' }, elPack, 'chan 1', 'tok');
assert.equal(speakTool.function.name, 'speak');
assert.deepEqual(speakTool.function.parameters, {
  type: 'object',
  properties: {
    text: { type: 'string', description: 'Only the Greek text to say, in Greek script with normal punctuation. No English, no romanization, no quotes or labels.', maxLength: 160 },
    language: { type: 'string', enum: ['el'], description: 'Language code of the text: always "el" (Greek).' },
  },
  required: ['text', 'language'],
});
assert.equal(speakTool.server.url, 'https://x.example/api/coach-speak?channel=chan%201&lang=el');
assert.deepEqual(speakTool.server.headers, { Authorization: 'Bearer tok' });
assert.ok(!Object.values(speakTool.server.headers!).some((value) => value.includes('{{')), 'No placeholders in headers');
assert.ok(speakTool.server.timeout_ms! >= 1000 && speakTool.server.timeout_ms! <= 100000);
// Prompt: the speak mechanics for every language and mode.
for (const pack of PRACTICE_LANGUAGES) {
  for (const mode of ['practice', 'scene'] as const) {
    const selection = { ...DEFAULT_SELECTION, language: pack.id } as LessonSelection;
    const text = getScenarioPrompt(selection, mode);
    for (const rule of [
      new RegExp(`Write it in English only: never put ${pack.name} words, ${pack.name} script or a romanization of ${pack.name} in it`),
      new RegExp(`call the speak tool with "text" set to only the ${pack.name} words, in ${pack.name} script`),
      new RegExp(`"language" set to "${pack.id}"`),
      /Never send romanization, English words, quotes, labels or notes in "text"/,
      new RegExp(`so the ${pack.name} always comes last in your turn`),
      /Call speak at most once per turn/,
      /When the tool result says it was queued, end your turn without adding words/,
      new RegExp(`The speech recognizer only knows English and ${pack.name}`),
      new RegExp(`${pack.name} text below is for the speak tool only, never for your reply`),
    ]) assert.match(text, rule, `${pack.id}/${mode}`);
    if (mode === 'scene') assert.match(text, /Every in-character line goes through the speak tool, one line per turn; your normal reply stays empty/);
    else assert.match(text, /then call speak with the .* expression so the learner hears it last/);
    // Greetings are spoken without the model: English only, no lesson expression.
    const greeting = getScenarioConfig(selection, mode, 'Priya').greeting;
    const lesson = getLesson(selection);
    assert.ok(![...lesson.vocabulary, ...lesson.dialogue].some(({ text: phrase }) => greeting.includes(phrase)), `${pack.id}/${mode}: greeting carries no target-language text`);
    if (getPracticeLanguage(pack.id).readingAid) assert.ok(!/(?![\p{Script=Latin}])\p{L}/u.test(greeting), `${pack.id}/${mode}: greeting has no ${pack.name} script`);
  }
}

assert.equal(presentation.name, 'Multilingual Speaking Coach');
assert.ok(presentation.builtWith.includes('managed MiniMax / Cartesia TTS') && presentation.builtWith.includes('Agora ARES'));
for (const { name } of DISPLAY_LANGUAGES) assert.ok(presentation.summary.includes(name), 'Summary lists ' + name);
assert.match(presentation.boundaryShort, /No pronunciation scores/);
for (const { path } of presentation.developer.extensionPoints) assert.ok(fs.existsSync(path), 'Extension point must exist: ' + path);
assert.doesNotMatch(JSON.stringify([config, presentation]), /it-support|troubleshoot|printer|needs-human|Deepgram|translator/i);
console.log(`Scenario config, coaching rules, speak tool contract and provider registry passed: ${config.id}`);
