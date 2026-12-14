import assert from 'node:assert/strict';
import { getScenarioPrompt } from '../lib/agent-config';
import type { InspectionMessage } from '../lib/inspection';
import { LESSON_IDS, PRACTICE_LANGUAGES, getLesson, type LessonSelection } from '../lib/lessons';
import { createLearnerMatcher, expressionInTranscript, getLessonProgress, getSessionProgress } from '../lib/progress';
import {
  NOT_ENOUGH_EVIDENCE, RECAP_LIMITS, buildRecapInstruction, groundRecap, learnerTurns, prepareTranscript,
} from '../lib/recap';

let seq = 0;
const user = (text: string, streaming = false): InspectionMessage => ({ id: 'u' + ++seq, role: 'user', text, streaming });
const agent = (text: string): InspectionMessage => ({ id: 'a' + ++seq, role: 'agent', text });

// --- Progress: deterministic transcript matching ---
for (const language of ['es', 'el', 'hi', 'ja', 'ko'] as const) {
  const selection: LessonSelection = { language, level: 'beginner', lessonId: 'greetings' };
  const lesson = getLesson(selection);
  const [first, second] = lesson.vocabulary;
  const fixture = lesson.errors[0];
  const quoted = `${first.text} ${second.text} ${fixture.learner} ${fixture.corrected}`;
  const third = lesson.vocabulary.slice(2).find(({ text }) => !quoted.includes(text))!;
  assert.ok(third, `${language}: needs a term not quoted in this test`);
  const partial = second.text.replace(/[.,!?¿¡।。、]/g, '');
  const base = [
    agent(`Let's start. ${first.text}`),
    // Case, punctuation and spacing differences still match; the learner produced the term.
    user(`  ${first.text.toLocaleUpperCase(language)}!!  `),
    agent(`Now try: ${second.text}`),
  ];
  const tail = [agent(`Common mistake: ${fixture.learner} → ${fixture.corrected}`), user('   '), user('…'), user('…', true)];
  const progress = getLessonProgress({ selection, messages: [...base, user(partial, true), ...tail] });
  const card = (text: string) => progress.cards.find((entry) => entry.text === text)!;
  assert.equal(progress.cards.length, 6);
  assert.ok(card(first.text).modeled && card(first.text).produced, `${language}: modeled and produced`);
  assert.ok(card(second.text).modeled, `${language}: second term modeled`);
  assert.ok(!card(second.text).produced, `${language}: a learner turn still streaming never marks a card`);
  assert.ok(!card(third.text).modeled && !card(third.text).produced, `${language}: untouched term`);
  // Fixtures the coach quotes are never learner turns.
  assert.deepEqual(progress.learnerTurns, [`${first.text.toLocaleUpperCase(language)}!!`], `${language}: only completed real learner turns are quoted`);
  assert.ok(!progress.learnerTurns.some((turn) => turn.includes(fixture.learner)));
  // Completing the same turn marks it; marks only grow as completed turns are added.
  const completed = getLessonProgress({ selection, messages: [...base, user(partial), ...tail] });
  const completedCard = completed.cards.find((entry) => entry.text === second.text)!;
  assert.ok(completedCard.produced, `${language}: completed learner turn marks the card`);
  assert.deepEqual(completed.learnerTurns, [`${first.text.toLocaleUpperCase(language)}!!`, partial], `${language}: learner turns are verbatim`);
  for (const [index, entry] of progress.cards.entries()) {
    assert.ok(!entry.produced || completed.cards[index].produced, `${language}: marks are monotonic`);
  }
  // A term only the coach said is modeled, never produced.
  const coachOnly = getLessonProgress({ selection, messages: [agent(third.text), user('Okay')] }).cards.find((entry) => entry.text === third.text)!;
  assert.ok(coachOnly.modeled && !coachOnly.produced, `${language}: coach-only term is modeled, not produced`);
}

const produced = (selection: LessonSelection, text: string) =>
  getLessonProgress({ selection, messages: [user(text)] }).cards.filter((card) => card.produced).map((card) => card.text);
const at = (language: LessonSelection['language'], lessonId: LessonSelection['lessonId']): LessonSelection => ({ language, level: 'beginner', lessonId });

// Word boundaries in space-separated scripts.
assert.deepEqual(produced(at('es', 'greetings'), 'Viajé a Holanda'), [], 'Hola must not match inside Holanda');
assert.deepEqual(produced(at('es', 'greetings'), 'Ho la'), [], 'Two short words must not fuse into Hola');
assert.deepEqual(produced(at('es', 'greetings'), '¡HOLA, señora!'), ['Hola'], 'Case and punctuation are ignored');
assert.deepEqual(produced(at('es', 'greetings'), 'Hola'), ['Hola']);
assert.ok(!expressionInTranscript({ text: 'Tag' }, 'Guten Tagebuch', 'de'), 'Whole tokens only');
assert.ok(expressionInTranscript({ text: 'Guten Abend' }, 'Ja, guten   Abend!', 'de'), 'Spacing is ignored');
assert.ok(!expressionInTranscript({ text: 'Guten Abend' }, 'Guten Tag. Abend', 'de'), 'Tokens must be contiguous');

// Accent-folded fallback for Latin and Greek only.
assert.deepEqual(produced(at('es', 'greetings'), 'Adios'), ['Adiós'], 'Adios counts for Adiós');
assert.ok(produced(at('el', 'greetings'), 'Χαιρω πολυ').includes('Χαίρω πολύ'), 'Greek without tonos matches the accented term');
assert.ok(produced(at('el', 'greetings'), 'ΧΑΙΡΩ ΠΟΛΥ').includes('Χαίρω πολύ'), 'Greek capitals without tonos match');
assert.ok(produced(at('el', 'greetings'), 'Γειά σας').includes('Γεια σας'), 'An extra Greek accent still matches');

// Placeholder names and cities: the name-free frame counts.
assert.deepEqual(produced(at('es', 'greetings'), 'Me llamo Sam'), ['Me llamo Alex'], 'Me llamo Sam collects the name card');
assert.deepEqual(produced(at('es', 'where-you-live'), 'Vivo en Austin y soy de Miami'), ['Vivo en Chicago', 'Soy de Boston']);
assert.deepEqual(produced(at('fr', 'greetings'), "Je m’appelle Sam"), ["Je m'appelle Alex"], 'Typographic apostrophe');
assert.deepEqual(produced(at('de', 'where-you-live'), 'Ich wohne in der Nähe'), ['Ich wohne in der Nähe'], 'An accept form never matches inside another card');
assert.deepEqual(produced(at('de', 'where-you-live'), 'Ich wohne in Austin'), ['Ich wohne in Chicago']);
assert.deepEqual(produced(at('el', 'greetings'), 'Με λένε Σαμ'), ['Με λένε Άλεξ']);
assert.deepEqual(produced(at('el', 'where-you-live'), 'Μένω στη Νέα Υόρκη'), ['Μένω στο Σικάγο']);
assert.deepEqual(produced(at('hi', 'greetings'), 'मेरा नाम सैम है'), ['मेरा नाम एलेक्स है']);
assert.deepEqual(produced(at('hi', 'where-you-live'), 'मैं ऑस्टिन से हूं'), ['मैं बोस्टन से हूँ'], 'Anusvara spelling of हूँ');
assert.deepEqual(produced(at('ja', 'where-you-live'), 'オースティンに住んでいます'), ['シカゴに住んでいます']);
assert.deepEqual(produced(at('ja', 'where-you-live'), 'どこに住んでいますか'), ['どこに住んでいますか'], 'に住んでいます never collects inside the question');
assert.deepEqual(produced(at('ko', 'where-you-live'), '오스틴에 살아요'), ['시카고에 살아요']);

// Devanagari vowel signs are part of the match: a different word with the same consonants does not count.
{
  const selection = at('hi', 'greetings');
  const target = getLesson(selection).vocabulary.find(({ text }) => /[ा-ौ]/.test(text));
  assert.ok(target, 'Hindi greetings needs a term with a vowel sign');
  const card = (text: string) => getLessonProgress({ selection, messages: [user(text)] }).cards.find(({ text: t }) => t === target.text)!;
  assert.ok(!card(target.text.replace(/[ा-ौ]/g, '')).produced, 'Hindi matching must keep vowel signs');
  assert.ok(!card(target.text.replace(/[ा-ौ]/g, 'ा')).produced, 'A different Hindi vowel sign does not match');
  assert.ok(card(target.text).produced);
  // The nukta is ignored either way.
  const nukta = getLesson(selection).vocabulary.find(({ text }) => text.normalize('NFD').includes('़'))!;
  assert.ok(nukta, 'Hindi greetings needs a term with a nukta');
  assert.ok(produced(selection, nukta.text.normalize('NFD').replace(/़/g, '')).includes(nukta.text), 'Nukta is ignored');
}

// Hangul: left word boundary only; particles attach on the right; spacing is free.
assert.ok(expressionInTranscript({ text: '학교' }, '학교에 가요', 'ko'), 'Korean term with an attached particle matches');
assert.ok(!expressionInTranscript({ text: '학교' }, '대학교에 가요', 'ko'), 'Korean term glued to a preceding syllable does not match');
assert.ok(produced(at('ko', 'asking-for-help'), '다시 한 번 말씀해 주세요').includes('다시 한번 말씀해 주세요'), 'Korean spacing is free');
assert.ok(!produced(at('ko', 'ordering'), '정말감사합니다').includes('감사합니다'), 'Glued Korean prefix blocks the match');

// Han/Kana: substring matching, plus kana/kanji accept variants.
assert.ok(produced(at('ja', 'greetings'), 'えっと、こんにちは田中さん').includes('こんにちは'), 'Japanese substring matching');
assert.ok(produced(at('ja', 'asking-for-help'), 'すみません、分かりません').includes('わかりません'), 'Kanji 分かりません counts');
assert.ok(produced(at('ja', 'greetings'), 'よろしくおねがいします').includes('よろしくお願いします'), 'Kana お願い variant counts');
assert.ok(produced(at('ja', 'greetings'), 'お名前はなんですか').includes('お名前は何ですか'));
assert.ok(produced(at('el', 'ordering'), 'Συγνώμη').includes('Συγγνώμη'), 'Greek Συγνώμη spelling counts');
// --- Near-miss ("close") matching: completed learner turns, Latin/Greek only ---
{
  const name = at('es', 'greetings');
  const nameCard = 'Me llamo Alex';
  for (const heard of ['Megamo Marcos', 'Miyamo Marcos', 'Mi llamo Marcos']) {
    assert.deepEqual(produced(name, heard), [nameCard], `close match collects the name card: ${heard}`);
  }
  // Documented limit: too far from "me llamo" to accept without letting English phrases through.
  assert.deepEqual(produced(name, 'Mieke Almo Marcos'), [], 'Mieke Almo stays below the threshold (known limit)');
  assert.deepEqual(produced(name, 'Me llamo Marcos'), [nameCard]);
  assert.deepEqual(produced(name, 'Holanda'), [], 'Holanda never collects Hola');
  assert.deepEqual(produced(name, 'Ola, señora'), ['Hola'], 'silent h: Ola counts for Hola (close)');
  assert.deepEqual(produced(name, 'Ho la'), [], 'short words never fuse');
  assert.deepEqual(produced(name, 'Hol'), []);
  assert.ok(produced(at('el', 'ordering'), 'Συγνωμη').includes('Συγγνώμη'));
  assert.ok(produced(at('el', 'greetings'), 'Χερο πολι').includes('Χαίρω πολύ'), 'Greek phonetic near-miss');
  // Coach turns and streaming turns never use near-miss matching.
  const coachOnly = getLessonProgress({ selection: name, messages: [agent('Megamo Marcos'), user('Megamo Marcos', true)] }).cards.find(({ text }) => text === nameCard)!;
  assert.ok(!coachOnly.modeled && !coachOnly.produced, 'no near-miss for coach or streaming turns');
  assert.ok(!expressionInTranscript({ text: 'Me llamo', accept: [] }, 'Megamo', 'es'), 'expressionInTranscript is exact unless asked');
  assert.ok(expressionInTranscript({ text: 'Me llamo' }, 'Megamo', 'es', { completedLearnerTurn: true }));
  // Other scripts are exact only.
  assert.ok(!produced(at('ko', 'greetings'), '안녕하세여').includes('안녕하세요'));
  assert.ok(!produced(at('hi', 'greetings'), 'नमसते').includes('नमस्ते'));
  assert.ok(!produced(at('ja', 'greetings'), 'こんにちわ').includes('こんにちは'));
  // No cross-collection: ordinary English, and each term's own words, across every Latin/Greek lesson.
  const english = 'Hello, my name is Sam and I live in a small town near the coast. Yesterday I went to the market and bought some bread, cheese and coffee. Could you please repeat that more slowly? Thank you very much for your help, see you later. I am from Boston, but my family moved to Chicago when I was young. Excuse me, where is the library? The weather is nice today and we might go hiking with our friends. Comment allez vous, mellow llama.';
  for (const language of ['es', 'fr', 'de', 'pt', 'el'] as const) {
    for (const lessonId of ['greetings', 'where-you-live', 'ordering', 'asking-for-help'] as const) {
      const selection = at(language, lessonId);
      for (const sentence of english.split(/(?<=[.?!])\s+/)) assert.deepEqual(produced(selection, sentence), [], `${language}/${lessonId}: English collects nothing: ${sentence}`);
      const vocabulary = getLesson(selection).vocabulary;
      for (const term of vocabulary) {
        const expected = vocabulary.filter((other) => other === term || expressionInTranscript({ text: other.text }, term.text, language)).map(({ text }) => text);
        assert.deepEqual(produced(selection, term.text), expected, `${language}/${lessonId}: "${term.text}" collects only itself`);
        // A one-letter slip still collects only this card.
        const slipped = term.text.replace(/[aeiouάέίόύ](?=[^aeiouάέίόύ]*$)/u, (vowel) => (vowel === 'a' ? 'e' : 'a'));
        const got = produced(selection, slipped);
        assert.ok(got.every((text) => expected.includes(text)), `${language}/${lessonId}: slip "${slipped}" cross-collected ${JSON.stringify(got)}`);
      }
    }
  }
}
// --- Wrong-script transcripts: a Latin transcript matching a card's romanized reading counts as 'close' ---
{
  const kinds = (selection: LessonSelection, text: string) => {
    const vocabulary = getLesson(selection).vocabulary;
    const result = createLearnerMatcher(vocabulary, selection.language)(text);
    return Object.fromEntries(vocabulary.flatMap((term, index) => (result[index] ? [[term.text, result[index]]] : [])));
  };
  // Greek: «Με λένε Μαρία» arriving in Latin letters, with or without accents, and other phonetic spellings.
  assert.deepEqual(kinds(at('el', 'greetings'), 'Me lene Maria'), { 'Με λένε Άλεξ': 'close' }, 'Greek name frame in Latin letters (own name)');
  assert.deepEqual(kinds(at('el', 'greetings'), 'Kaliméra!'), { 'Καλημέρα': 'close' }, 'Reading match is close even when identical');
  assert.deepEqual(kinds(at('el', 'greetings'), 'kalimera, ta leme'), { 'Καλημέρα': 'close', 'Τα λέμε': 'close' });
  assert.deepEqual(kinds(at('el', 'ordering'), 'Efharisto poli'), { 'Ευχαριστώ πολύ': 'close' }, 'Phonetic Latin spelling within the threshold');
  assert.deepEqual(kinds(at('el', 'asking-for-help'), 'Den katalaveno'), { 'Δεν καταλαβαίνω': 'close' });
  assert.deepEqual(kinds(at('el', 'greetings'), 'Καλημέρα'), { 'Καλημέρα': 'exact' }, 'Native script stays exact');
  // Hindi: Latin transcripts of Devanagari cards.
  assert.deepEqual(kinds(at('hi', 'greetings'), 'Namaste'), { 'नमस्ते': 'close' });
  assert.deepEqual(kinds(at('hi', 'greetings'), 'Mera nam Priya hai'), { 'मेरा नाम एलेक्स है': 'close' }, 'Hindi name frame in Latin letters (own name)');
  assert.deepEqual(kinds(at('hi', 'ordering'), 'Dhanyavaad'), { 'धन्यवाद': 'close' });
  assert.deepEqual(kinds(at('hi', 'asking-for-help'), 'Mujhe samajh nahin aaya'), { 'मुझे समझ नहीं आया': 'close' });
  // Japanese and Korean readings, and no one-word frame: "desu" alone never collects the name card.
  assert.deepEqual(kinds(at('ja', 'greetings'), 'Onamae wa nan desu ka'), { 'お名前は何ですか': 'close' }, 'A whole phrase beats a shorter form inside it');
  assert.deepEqual(kinds(at('ja', 'greetings'), 'Hai, sou desu'), {}, 'desu alone never collects the name card');
  assert.deepEqual(kinds(at('ko', 'ordering'), 'gamsahamnida'), { '감사합니다': 'close' });
  // Known limit: the first letter must agree, so a different romanization (Kamsahamnida, Yia sas, Hero poli) stays unmatched.
  assert.deepEqual(kinds(at('ko', 'ordering'), 'Kamsahamnida'), {}, 'known limit: k/g first letter');
  assert.deepEqual(kinds(at('el', 'greetings'), 'Yia sas'), {}, 'known limit: ELOT Geia vs phonetic Yia');
  // Negative cases: ordinary English and English-ish mishearings collect nothing in any reading pack.
  const control = [
    'Me too.', 'Money.', 'Calamari please.', 'My name is Maria.', 'Nice to meet you.', 'See you tomorrow.', 'I live in Chicago.',
    'Sorry, I do not understand.', 'Can you help me?', 'Where are you from?', 'Hi, how are you?', 'Okay, sure, yes, no, thanks.',
    'Then cut a lava.', 'Yes sauce.', 'Hello, my name is Sam and I live in a small town near the coast.',
    'Could you please repeat that more slowly?', 'Thank you very much for your help, see you later.', 'I need a coffee and a sandwich please.',
  ];
  for (const language of ['el', 'hi', 'ja', 'ko'] as const) {
    for (const lessonId of LESSON_IDS) {
      const selection = at(language, lessonId);
      for (const sentence of control) assert.deepEqual(kinds(selection, sentence), {}, `${language}/${lessonId}: English collects nothing: ${sentence}`);
      // Each card's own reading collects that card (close) and nothing else.
      for (const term of getLesson(selection).vocabulary) {
        assert.deepEqual(kinds(selection, term.reading!), { [term.text]: 'close' }, `${language}/${lessonId}: reading "${term.reading}" collects only its card`);
      }
    }
  }
  // Coach and streaming turns never use reading matches.
  const coach = getLessonProgress({ selection: at('el', 'greetings'), messages: [agent('Kalimera'), user('Kalimera', true)] }).cards.find(({ text }) => text === 'Καλημέρα')!;
  assert.ok(!coach.modeled && !coach.produced, 'no reading match for coach or streaming turns');
  assert.ok(expressionInTranscript(getLesson(at('el', 'greetings')).vocabulary[1], 'Kalimera', 'el', { completedLearnerTurn: true }), 'expressionInTranscript honours readings for completed learner turns');
  assert.ok(!expressionInTranscript(getLesson(at('el', 'greetings')).vocabulary[1], 'Kalimera', 'el'), 'and is exact otherwise');
}
const session = getSessionProgress([
  { selection: { language: 'el', level: 'beginner', lessonId: 'greetings' }, messages: [user('Γεια σας')] },
  { selection: { language: 'el', level: 'beginner', lessonId: 'ordering' }, messages: [user('one')] },
  { selection: { language: 'el', level: 'beginner', lessonId: 'greetings' }, messages: [user('two')] },
]);
assert.deepEqual(session.map(({ selection }) => selection.lessonId), ['greetings', 'ordering'], 'Repeat visits merge');
assert.deepEqual(session[0].learnerTurns, ['Γεια σας', 'two']);

// --- Coaching prompt: all six expressions before the wrap-up, one at a time, stop on request ---
for (const pack of PRACTICE_LANGUAGES) {
  for (const lessonId of LESSON_IDS) {
    const selection: LessonSelection = { language: pack.id, level: 'beginner', lessonId };
    const where = `${pack.id}/${lessonId}`;
    const practice = getScenarioPrompt(selection);
    const scene = getScenarioPrompt(selection, 'scene');
    for (const text of getLesson(selection).vocabulary.map(({ text }) => text)) assert.ok(practice.includes(text) && scene.includes(text), `${where}: every card expression is in the prompt`);
    // Practice: tasks are the spine; all six expressions are tried before the celebration.
    assert.match(practice, /three learner tasks are the spine of the lesson/, `${where}: tasks as spine`);
    assert.match(practice, /six target expressions/, `${where}: names the six expressions`);
    assert.match(practice, /You cannot see the screen, so keep track from this conversation of which expressions the learner has tried to say themselves; an expression only you said does not count/, `${where}: tracks from the conversation`);
    assert.match(practice, /one at a time: create a natural opening/, `${where}: one expression at a time`);
    assert.match(practice, /Never list the remaining expressions and never drill several in a row/, `${where}: no lists or drills`);
    assert.match(practice, /If the learner asks to stop or move on at any point, honour it at once/, `${where}: stop on request`);
    const wrap = practice.indexOf('Only when the learner has tried all six expressions, celebrate');
    assert.ok(wrap > 0 && practice.indexOf('Play the scene') > wrap, `${where}: celebration and Play the scene come only after all six`);
    assert.equal(practice.split('Play the scene').length, 2, `${where}: one Play the scene mention`);
    assert.doesNotMatch(practice, /completed all three learner tasks, THEN celebrate|When the learner has completed all three/, `${where}: old three-task wrap-up gone`);
    // Existing rules stay.
    // Speaking and listening: native pronunciation, phrases said on their own, no romanization, beginner input.
    for (const prompt of [practice, scene]) {
      assert.match(prompt, new RegExp(`# Speaking and listening to ${pack.name}`), `${where}: speech block`);
      assert.match(prompt, new RegExp(`like a native speaker of ${pack.name}|the way a native speaker of ${pack.name} says it`), `${where}: native pronunciation`);
      assert.match(prompt, /never English sounds or an English accent/, `${where}: no English accent`);
      assert.match(prompt, /Never pronounce a romanization or spell out a reading letter by letter/, `${where}: no romanization aloud`);
      assert.match(prompt, /with an English accent, hesitations and pauses, and may mix in English/, `${where}: beginner input`);
      assert.match(prompt, /Interpret an unclear attempt in light of this lesson's .* expressions, not as English words/, `${where}: interpret in lesson context`);
      assert.match(prompt, /ask them to repeat it instead of guessing/, `${where}: repeat instead of guessing`);
      assert.doesNotMatch(prompt, /speak .* expressions normally|reading aid for the screen/i, `${where}: old reading-aid wording gone`);
    }
    assert.match(practice, /Say each .* expression as its own complete phrase: finish the English sentence, pause briefly, say the whole .* phrase, pause, then continue in English\. Do not drop single .* words into the middle of an English sentence\./, `${where}: phrases on their own`);
    assert.match(practice, /The first time you model an expression, say it a little slower than normal but still fluently/, `${where}: slower first model`);
    assert.match(scene, new RegExp(`Speak ${pack.name} as a native speaker of ${pack.name} would`), `${where}: scene character is native`);
    for (const rule of [/Patience:/, /Do not celebrate each word out loud/, /never state counts, stars, cards, points/, /Being understood is the signal/, /Do not score or assess pronunciation/, /Only celebrate things the learner actually said/]) assert.match(practice, rule, `${where}: keeps ${rule}`);
    // Scene: openings for all six, in character; step out once at the end.
    assert.match(scene, /natural opening, in character, for each of the six target expressions of this lesson, one at a time/, `${where}: scene openings`);
    assert.match(scene, /Never list the expressions or prompt them outside the scene/, `${where}: scene stays in character`);
    assert.match(scene, /has had an opening for each of the six expressions, or asks to stop, which you honour at once\), step out of character once/, `${where}: scene ends after all six or on request`);
    assert.match(scene, /The only exception: if the learner explicitly asks for help/, `${where}: hints only on request`);
    assert.doesNotMatch(scene, /\(the learner has performed the three tasks, or asks to stop\)/, `${where}: old scene ending gone`);
  }
}

// --- Recap: input preparation and grounding ---
const transcript = prepareTranscript([
  { role: 'agent', text: 'Hola. ¿Cómo se llama usted?' },
  { role: 'user', text: ' Yo llamo Alex ' },
  { role: 'user', text: '' },
  { role: 'system', text: 'ignored' },
  { role: 'user', text: 42 },
  null,
  { role: 'agent', text: 'Common mistake: Buenos noches → Buenas noches' },
  { role: 'user', text: 'Buenas noches, me gusta Boston' },
]);
assert.deepEqual(learnerTurns(transcript), ['Yo llamo Alex', 'Buenas noches, me gusta Boston']);
assert.deepEqual(prepareTranscript('nope'), []);
const long = prepareTranscript(Array.from({ length: 500 }, (_, index) => ({ role: 'user', text: `turn ${index} ` + 'x'.repeat(1000) })));
assert.ok(long.length <= RECAP_LIMITS.turns && long.every(({ text }) => text.length <= RECAP_LIMITS.charsPerTurn));
assert.ok(long.reduce((sum, { text }) => sum + text.length, 0) <= RECAP_LIMITS.totalChars);
assert.ok(long.at(-1)!.text.startsWith('turn 499'), 'Keeps the most recent turns');

const grounded = groundRecap({
  strength: ' You greeted politely. ',
  improvements: [
    { quote: 'Yo llamo Alex', suggestion: 'Say "Me llamo Alex".' },
    { quote: 'Buenos noches', suggestion: 'Fabricated: only the coach said this.' },
    { quote: 'I am a fluent speaker', suggestion: 'Invented quote.' },
    { quote: 'Yo llamo Alex', suggestion: 'Duplicate.' },
    { quote: 'me gusta Boston', suggestion: 'Try "Me gusta mucho Boston".' },
    { quote: 'Buenas noches', suggestion: 'Over the cap.' },
  ],
}, learnerTurns(transcript));
assert.deepEqual(grounded, {
  available: true,
  strength: 'You greeted politely.',
  improvements: [
    { quote: 'Yo llamo Alex', suggestion: 'Say "Me llamo Alex".' },
    { quote: 'me gusta Boston', suggestion: 'Try "Me gusta mucho Boston".' },
  ],
});
assert.equal(groundRecap({ strength: '', improvements: [] }, ['x']).available, false);
assert.equal(groundRecap('garbage', ['x']).available, false);
assert.deepEqual(groundRecap({ strength: 'Good effort.', improvements: 'nope' }, ['x']), { available: true, strength: 'Good effort.', improvements: [] });
const instruction = buildRecapInstruction('Greek');
assert.match(instruction, /Greek/);
assert.match(instruction, /do not score or comment on pronunciation, accent or fluency/);
assert.match(instruction, /never assign the learner a CEFR/);

// --- Recap route with intercepted transport ---
async function verifyRecapRoute() {
  const { POST } = await import('../app/api/recap/route');
  const call = async (body: unknown) => {
    const response = await POST(new Request('http://localhost/api/recap', { method: 'POST', body: JSON.stringify(body) }));
    return { status: response.status, json: await response.json() as Record<string, unknown> };
  };
  const originalFetch = globalThis.fetch;
  const requests: { url: string; headers: Headers; body: Record<string, unknown> }[] = [];
  let reply: () => Promise<Response> = async () => Response.json({});
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    requests.push({ url: String(input), headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) });
    return reply();
  }) as typeof fetch;
  const savedKey = process.env.OPENAI_API_KEY;
  const savedModel = process.env.OPENAI_RECAP_MODEL;
  try {
    process.env.OPENAI_API_KEY = 'synthetic-openai-key';
    delete process.env.OPENAI_RECAP_MODEL;

    // No learner turns: unavailable, and no model is called.
    const empty = await call({ practice_language: 'el', transcript: [{ role: 'agent', text: 'Γεια σας!' }] });
    assert.equal(empty.status, 200);
    assert.deepEqual(empty.json, NOT_ENOUGH_EVIDENCE);
    assert.equal(requests.length, 0, 'No fetch without learner turns');

    assert.equal((await call({ practice_language: 'xx', transcript: [] })).status, 400);
    assert.match(String((await call({ practice_language: 'xx', transcript: [] })).json.error), /practice_language/);
    assert.equal((await call({ practice_language: 'es' })).status, 400);

    const learner = [{ role: 'agent', text: '¿Cómo se llama usted?' }, { role: 'user', text: 'Yo llamo Alex' }];
    reply = async () => Response.json({
      status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ strength: 'You answered the question.', improvements: [{ quote: 'Yo llamo Alex', suggestion: 'Me llamo Alex.' }, { quote: 'Soy Alex', suggestion: 'Invented.' }] }) }] }],
    });
    const ok = await call({ practice_language: 'es', transcript: learner });
    assert.deepEqual(ok.json, { available: true, strength: 'You answered the question.', improvements: [{ quote: 'Yo llamo Alex', suggestion: 'Me llamo Alex.' }] });
    const sent = requests.at(-1)!;
    assert.equal(sent.url, 'https://api.openai.com/v1/responses');
    assert.equal(sent.headers.get('authorization'), 'Bearer synthetic-openai-key');
    assert.equal(sent.body.store, false);
    assert.equal(sent.body.model, 'gpt-6.1-terra');
    const config = (sent.body.text as { format: Record<string, unknown> }).format;
    assert.equal(config.type, 'json_schema');
    assert.equal(config.strict, true);
    assert.ok(config.schema);
    assert.match(JSON.stringify(sent.body.input), /Learner: Yo llamo Alex/);
    assert.match(JSON.stringify(sent.body.input), /Spanish/);

    process.env.OPENAI_RECAP_MODEL = 'override-model';
    await call({ practice_language: 'es', transcript: learner });
    assert.equal(requests.at(-1)!.body.model, 'override-model');

    for (const failure of [
      async () => Response.json({ status: 'incomplete', output: [] }),
      async () => Response.json({ status: 'completed', output: [{ type: 'message', content: [{ type: 'refusal' }] }] }),
      async () => new Response('quota', { status: 429 }),
      async () => Response.json({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: 'not json' }] }] }),
      async () => Response.json({ status: 'completed', output: [] }),
      async () => { throw new TypeError('network down'); },
    ]) {
      reply = failure;
      const result = await call({ practice_language: 'es', transcript: learner });
      assert.equal(result.status, 200, 'Model failures still return 200');
      assert.equal(result.json.available, false);
      assert.ok(typeof result.json.reason === 'string' && result.json.reason.length > 0);
      assert.ok(!JSON.stringify(result.json).includes('synthetic-openai-key'), 'Never echo the key');
    }

    delete process.env.OPENAI_API_KEY;
    const before = requests.length;
    const missing = await call({ practice_language: 'es', transcript: learner });
    assert.equal(missing.json.available, false);
    assert.match(String(missing.json.reason), /OPENAI_API_KEY/);
    assert.equal(requests.length, before, 'No fetch without a key');
  } finally {
    globalThis.fetch = originalFetch;
    if (savedKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = savedKey;
    if (savedModel === undefined) delete process.env.OPENAI_RECAP_MODEL; else process.env.OPENAI_RECAP_MODEL = savedModel;
  }
}

verifyRecapRoute()
  .then(() => console.log('Progress matching, recap grounding and recap route passed'))
  .catch((error) => { console.error(error); process.exitCode = 1; });
