import assert from 'node:assert/strict';
import type { InspectionMessage } from '../lib/inspection';
import { LESSON_IDS, PRACTICE_LANGUAGES, getLesson, type LessonSelection, type PracticeLanguage } from '../lib/lessons';
import {
  EMPTY_HISTORY, getLessonGame, getSessionGame, getTermFollow, mergeHistory,
  type CardTier, type GameSegment, type LessonGame, type SessionMode,
} from '../lib/game';
import type { LanguagePack, Term } from '../lib/curriculum/schema';
import { canShowNameOnCard, personalizeTerms } from '../lib/learner-name';
import { getShareCard } from '../lib/game';

let seq = 0;
const user = (text: string, streaming = false): InspectionMessage => ({ id: 'u' + ++seq, role: 'user', text, streaming });
const coach = (text: string, streaming = false): InspectionMessage => ({ id: 'a' + ++seq, role: 'agent', text, streaming });
const at = (language: PracticeLanguage, lessonId: LessonSelection['lessonId']): LessonSelection => ({ language, level: 'beginner', lessonId });
const seg = (selection: LessonSelection, messages: InspectionMessage[], mode: SessionMode = 'practice'): GameSegment => ({ selection, messages, mode });
const game = (segments: GameSegment[]) => getLessonGame(segments)!;
const RANK: Record<CardTier, number> = { unseen: 0, heard: 1, said: 2, own: 3, again: 4 };
const vocab = (selection: LessonSelection) => getLesson(selection).vocabulary;

// --- Only completed learner turns earn anything ---
for (const language of ['es', 'el', 'hi', 'ja', 'ko'] as const) {
  const selection = at(language, 'greetings');
  const [first] = vocab(selection);
  const streaming = game([seg(selection, [coach('Hi!'), user(first.text, true)])]);
  assert.equal(streaming.cards[0].tier, 'unseen', `${language}: streaming learner turn earns nothing`);
  assert.equal(streaming.events.length, 0);
  assert.equal(streaming.learnerTurns, 0);
  const done = game([seg(selection, [coach('Hi!'), user(first.text)])]);
  assert.equal(done.cards[0].tier, 'own', `${language}: completed turn earns`);
  assert.deepEqual(done.events.map(({ kind }) => kind).filter((kind) => kind.startsWith('card')), ['card-said', 'card-own']);
  // Placeholders are not turns.
  assert.equal(game([seg(selection, [user('…'), user('   ')])]).learnerTurns, 0);
}

// --- heard vs said; own vs echo ---
{
  const selection = at('es', 'greetings');
  const [hola, noches] = vocab(selection);
  const coachOnly = game([seg(selection, [coach(`Say: ${hola.text}`), user('Okay')])]);
  assert.equal(coachOnly.cards[0].tier, 'heard', 'coach-only term is heard, not said');
  assert.ok(coachOnly.cards[0].heard && !coachOnly.cards[0].firstSaidTurnId);
  const echo = game([seg(selection, [coach(`Repeat after me: ${hola.text}`), user('Hola')])]);
  assert.equal(echo.cards[0].tier, 'said', 'echo of the coach turn is said, not own');
  assert.ok(!echo.events.some(({ kind }) => kind === 'card-own'));
  const own = game([seg(selection, [coach(`Repeat: ${hola.text}`), user('Hola'), coach('Great. How do you greet someone in the evening?'), user(noches.text), coach('Now greet me again.'), user('¡Hola!')])]);
  assert.equal(own.cards[0].tier, 'own', 'said later without the coach just saying it → own');
  assert.equal(own.cards[1].tier, 'own');
  assert.equal(own.events.filter(({ kind, term }) => kind === 'card-said' && term === 0).length, 1, 'card-said once');
  // Fixture text inside a coach turn never counts.
  const fixture = getLesson(selection).errors[0];
  const quoted = game([seg(selection, [coach(`Common mistake: ${fixture.learner} → ${fixture.corrected}`)])]);
  assert.equal(quoted.events.length, 0);
  assert.ok(quoted.cards.every(({ tier }) => tier === 'unseen' || tier === 'heard'));
}

// --- pair ---
{
  const selection = at('el', 'greetings');
  const [geia, , name] = vocab(selection);
  const paired = game([seg(selection, [coach('Πώς σας λένε;'), user(`${geia.text}! Με λένε Σαμ.`)])]);
  assert.equal(paired.events.filter(({ kind }) => kind === 'pair').length, 1, 'two cards in one turn → pair');
  assert.ok(paired.cards[0].firstSaidTurnId && paired.cards[2].firstSaidTurnId, name.text);
  assert.equal(game([seg(selection, [user(geia.text)])]).events.filter(({ kind }) => kind === 'pair').length, 0);
}

// --- fixed-it ---
{
  const es = at('es', 'greetings');
  const [yo] = getLesson(es).errors;
  const fixed = game([seg(es, [user(yo.learner), coach('Say it with me: Me llamo Alex.'), user(yo.corrected)])]);
  assert.equal(fixed.events.filter(({ kind }) => kind === 'fixed-it').length, 1, 'error then correction → fixed-it');
  assert.equal(game([seg(es, [user(yo.corrected)])]).events.filter(({ kind }) => kind === 'fixed-it').length, 0, 'no earlier error → no fixed-it');
  assert.equal(game([seg(es, [user(yo.corrected), user(yo.learner)])]).events.filter(({ kind }) => kind === 'fixed-it').length, 0, 'order matters');
  assert.equal(game([seg(es, [user(yo.learner), user(`${yo.learner}, no, ${yo.corrected}`)])]).events.filter(({ kind }) => kind === 'fixed-it').length, 0, 'a turn that still contains the error is not a fix');
  // An error form contained in its own correction ("Je ne comprends" in "Je ne comprends pas") is not an error.
  const fr = at('fr', 'asking-for-help');
  const comprends = getLesson(fr).errors.find(({ learner }) => learner === 'Je ne comprends')!;
  assert.equal(game([seg(fr, [user(comprends.corrected), user(comprends.corrected)])]).events.filter(({ kind }) => kind === 'fixed-it').length, 0);
  assert.equal(game([seg(fr, [user(comprends.learner), user(comprends.corrected)])]).events.filter(({ kind }) => kind === 'fixed-it').length, 1);
  // spoken: false fixtures are skipped.
  const de = at('de', 'greetings');
  const silent = getLesson(de).errors.filter(({ spoken }) => spoken === false);
  assert.ok(silent.length > 0, 'German greetings has spoken: false fixtures');
  for (const fixture of silent) {
    assert.equal(game([seg(de, [user(fixture.learner), user(fixture.corrected)])]).events.filter(({ kind }) => kind === 'fixed-it').length, 0, `spoken:false skipped: ${fixture.learner}`);
  }
}

// --- tasks, stars, all-tasks, full-set (every pack, every lesson) ---
for (const pack of PRACTICE_LANGUAGES as readonly LanguagePack[]) {
  for (const lessonId of LESSON_IDS) {
    const selection = at(pack.id as PracticeLanguage, lessonId);
    const lesson = getLesson(selection);
    const evidence = lesson.taskTerms.map((indices) => lesson.vocabulary[indices[0]].text);
    const messages: InspectionMessage[] = [];
    let previous: LessonGame | null = null;
    evidence.forEach((text, index) => {
      messages.push(coach('Your turn.'), user(text));
      const current = game([seg(selection, messages)]);
      assert.ok(current.stars >= index + 1, `${pack.id}/${lessonId}: stars after task ${index + 1}`);
      if (previous) assert.ok(current.stars >= previous.stars);
      previous = current;
    });
    const all = game([seg(selection, messages)]);
    assert.equal(all.stars, 3, `${pack.id}/${lessonId}: three stars`);
    assert.equal(all.events.filter(({ kind }) => kind === 'all-tasks').length, 1);
    assert.ok(all.tasks.every((task, index) => task.done && task.prompt === lesson.prompts[index] && task.evidenceTurnId && task.evidenceTerm !== undefined));
    for (const term of lesson.vocabulary) messages.push(coach('Next.'), user(term.text));
    const full = game([seg(selection, messages)]);
    assert.ok(full.cards.every(({ tier }) => RANK[tier] >= RANK.said), `${pack.id}/${lessonId}: all six said`);
    assert.equal(full.events.filter(({ kind }) => kind === 'full-set').length, 1, `${pack.id}/${lessonId}: full-set once`);
    assert.equal(full.sceneMedal, false, 'no scene medal from practice');
  }
}

// --- Monotonic over prefixes; stable ids; quotes are verbatim completed learner turns ---
for (const language of ['es', 'el', 'hi', 'ja', 'ko'] as const) {
  for (const lessonId of LESSON_IDS) {
    const selection = at(language, lessonId);
    const lesson = getLesson(selection);
    const script: InspectionMessage[] = [];
    lesson.vocabulary.forEach((term, index) => {
      script.push(coach(`Try this: ${term.text}`));
      script.push(user(index % 2 ? term.text : `um ${term.text}`));
      script.push(user(lesson.vocabulary[(index + 2) % 6].text));
    });
    script.push(user(lesson.errors[0].learner), user(lesson.errors[0].corrected));
    let before: LessonGame | null = null;
    for (let length = 1; length <= script.length; length++) {
      const now = game([seg(selection, script.slice(0, length))]);
      if (before) {
        now.cards.forEach((card, index) => assert.ok(RANK[card.tier] >= RANK[before!.cards[index].tier], `${language}/${lessonId}: tier regressed at ${length}`));
        assert.ok(now.stars >= before.stars);
        assert.deepEqual(now.events.slice(0, before.events.length).map(({ id }) => id), before.events.map(({ id }) => id), 'events only append');
      }
      before = now;
    }
    const learnerTexts = new Set(script.filter(({ role, streaming }) => role === 'user' && !streaming).map(({ text }) => text.trim()));
    for (const event of before!.events) assert.ok(learnerTexts.has(event.quote), `quote is a verbatim learner turn: ${event.quote}`);
    assert.equal(new Set(before!.events.map(({ id }) => id)).size, before!.events.length, 'event ids unique');
  }
}

// --- Lesson switch merge; identical ids on recompute; scene medal only from a scene ---
{
  const greetings = at('ko', 'greetings');
  const ordering = at('ko', 'ordering');
  const g = getLesson(greetings);
  const o = getLesson(ordering);
  const first = seg(greetings, [coach('안녕하세요!'), user(g.vocabulary[0].text)]);
  const other = seg(ordering, [user(o.vocabulary[1].text)]);
  const back = seg(greetings, [user(g.vocabulary[1].text)]);
  const segments = [first, other, back];
  const merged = getLessonGame(segments, greetings)!;
  assert.equal(merged.cards[0].tier, 'said', 'cards survive a lesson switch');
  assert.equal(merged.cards[1].tier, 'own');
  assert.equal(getLessonGame(segments)!.key, 'ko:beginner:greetings', 'defaults to the last segment lesson');
  const session = getSessionGame(segments);
  assert.deepEqual(session.lessons.map(({ key }) => key), ['ko:beginner:greetings', 'ko:beginner:ordering']);
  assert.deepEqual(session.lessons[0].events.map(({ id }) => id), merged.events.map(({ id }) => id), 'session and lesson ids match');
  assert.deepEqual(getSessionGame(segments).lessons.map(({ events }) => events.map(({ id }) => id)), session.lessons.map(({ events }) => events.map(({ id }) => id)), 'recompute yields identical ids');
  assert.ok(merged.events.every(({ id }) => /^\d+:[^:]+:[a-z-]+:/.test(id)));
  assert.ok(merged.events.some(({ id }) => id.startsWith('2:')), 'segment index is the session index');

  // Scene medal: all three tasks inside one scene segment.
  const lesson = g;
  const tasks = lesson.taskTerms.map((indices) => user(lesson.vocabulary[indices[0]].text));
  const practiceAll = getLessonGame([seg(greetings, tasks.slice())])!;
  assert.equal(practiceAll.stars, 3);
  assert.equal(practiceAll.sceneMedal, false);
  const split = getLessonGame([seg(greetings, tasks.slice(0, 2)), seg(greetings, [coach('안녕하세요!'), tasks[2]], 'scene')])!;
  assert.equal(split.stars, 3, 'stars merge across practice and scene');
  assert.equal(split.sceneMedal, false, 'scene medal needs all three tasks inside the scene');
  const scene = getLessonGame([seg(greetings, tasks.slice(0, 1)), seg(greetings, [coach('안녕하세요!'), ...lesson.taskTerms.map((indices) => user(lesson.vocabulary[indices[0]].text))], 'scene')])!;
  assert.equal(scene.sceneMedal, true);
  assert.equal(scene.events.filter(({ kind }) => kind === 'scene-medal').length, 1);
  assert.deepEqual(scene.modes, ['practice', 'scene']);
}

// --- Zero learner turns: nothing ---
{
  const selection = at('hi', 'greetings');
  const empty = getSessionGame([seg(selection, [coach('नमस्ते! मेरा नाम एलेक्स है।'), user('नमस्ते', true)])]);
  assert.equal(empty.lessons[0].learnerTurns, 0);
  assert.deepEqual(empty.lessons[0].events, []);
  assert.deepEqual(empty.highlights, []);
  assert.equal(empty.lessons[0].stars, 0);
  assert.deepEqual(getSessionGame([]), { lessons: [], highlights: [] });
  assert.equal(getLessonGame([]), null);
}

// --- Highlights: at most three, own > fixed-it > pair > card-said ---
{
  const selection = at('es', 'greetings');
  const [yo] = getLesson(selection).errors;
  const session = getSessionGame([seg(selection, [
    coach('Hola'), user('Hola'), // card-said only (echo)
    user(yo.learner), coach('Me llamo Alex.'), user(yo.corrected), // fixed-it (echo of name card)
    coach('Next?'), user('Mucho gusto. Adiós.'), // own + pair
    coach('And in the evening?'), user('Buenas noches'), // own
  ])]);
  assert.ok(session.highlights.length <= 3);
  assert.deepEqual(session.highlights.map(({ kind }) => kind), ['card-own', 'card-own', 'fixed-it']);
  assert.equal(new Set(session.highlights.map(({ quote }) => quote)).size, session.highlights.length, 'one highlight per quote');
}

// --- History: 'again' only with history; mergeHistory pure and monotonic ---
{
  const selection = at('ja', 'asking-for-help');
  const lesson = getLesson(selection);
  const segments = [seg(selection, [coach('どうぞ。'), user('分かりません'), user(lesson.vocabulary[2].text)])];
  const first = getSessionGame(segments);
  assert.ok(first.lessons[0].cards.every(({ tier }) => tier !== 'again'), 'no again without history');
  const frozen = JSON.stringify(EMPTY_HISTORY);
  const history = mergeHistory(null, first, 1_000, '2026-11-20');
  assert.equal(JSON.stringify(EMPTY_HISTORY), frozen, 'mergeHistory does not mutate');
  assert.equal(history.lessons['ja:beginner:asking-for-help'].bestStars, first.lessons[0].stars);
  assert.deepEqual(history.practiceDays, ['2026-11-20']);
  const again = getSessionGame(segments, history);
  assert.equal(again.lessons[0].cards[1].tier, 'again', 'said in an earlier session and again now');
  assert.equal(again.lessons[0].cards[0].tier, 'unseen', 'history alone never marks a card');
  const snapshot = JSON.stringify(history);
  const weaker = getSessionGame([seg(selection, [user('すみません')])]);
  const next = mergeHistory(history, weaker, 2_000, '2026-11-20');
  assert.equal(JSON.stringify(history), snapshot, 'input history unchanged');
  const entry = next.lessons['ja:beginner:asking-for-help'];
  assert.ok(entry.bestStars >= history.lessons['ja:beginner:asking-for-help'].bestStars, 'bestStars never drops');
  assert.deepEqual(next.practiceDays, ['2026-11-20'], 'practice days deduped');
  assert.equal(entry.cards[1].tier, history.lessons['ja:beginner:asking-for-help'].cards[1].tier, 'tiers never drop');
  assert.equal(entry.cards[1].firstSessionAt, 1_000);
  const third = mergeHistory(next, again, 3_000, '2026-11-21');
  assert.equal(third.lessons['ja:beginner:asking-for-help'].cards[1].tier, 'again');
  assert.equal(third.lessons['ja:beginner:asking-for-help'].cards[1].lastSessionAt, 3_000);
  assert.deepEqual(third.practiceDays, ['2026-11-20', '2026-11-21']);
  assert.deepEqual(mergeHistory(third, again, 3_000, '2026-11-21'), third, 'merging the same session twice is idempotent');
  const noTurns = mergeHistory(third, getSessionGame([seg(at('el', 'ordering'), [coach('Γεια σας')])]), 4_000, '2026-11-22');
  assert.deepEqual(noTurns.practiceDays, third.practiceDays, 'no learner turns → no practice day');
  assert.equal(noTurns.lessons['el:beginner:ordering'], undefined);
}

// --- Karaoke follow-along (visual only) ---
{
  const lit = (term: Pick<Term, 'text' | 'accept'>, text: string, locale: string) => getTermFollow(term, text, locale);
  // Segments rejoin to the exact term text for every card of every pack.
  for (const pack of PRACTICE_LANGUAGES as readonly LanguagePack[]) {
    for (const lessonId of LESSON_IDS) {
      for (const term of pack.lessons[lessonId].vocabulary as readonly Term[]) {
        const follow = lit(term, '', pack.id);
        assert.equal(follow.segments.map(({ text }) => text).join(''), term.text, `${pack.id}: segments rejoin "${term.text}"`);
        assert.equal(follow.reachedCount, 0);
        assert.equal(follow.total, follow.segments.length);
        const full = lit(term, `${term.text}`, pack.id);
        assert.ok(full.complete && full.reachedCount === full.total && full.segments.every(({ reached }) => reached), `${pack.id}: full phrase complete "${term.text}"`);
        // Progressive prefixes light progressively and monotonically.
        let previous = 0;
        for (let end = 1; end <= term.text.length; end++) {
          const count = lit(term, term.text.slice(0, end), pack.id).reachedCount;
          assert.ok(count >= previous, `${pack.id}: follow regressed on "${term.text.slice(0, end)}"`);
          previous = count;
        }
        assert.equal(previous, follow.total);
        assert.equal(lit(term, 'zzz qqq', pack.id).reachedCount, 0, 'unrelated text lights nothing');
      }
    }
  }
  const llamo = { text: 'Me llamo Alex', accept: ['Me llamo'] };
  assert.equal(lit(llamo, 'Me', 'es').reachedCount, 1);
  assert.equal(lit(llamo, 'Bueno, me llamo', 'es').reachedCount, 2, 'frame lights its words');
  assert.ok(!lit(llamo, 'Me llamo', 'es').complete);
  assert.ok(lit(llamo, 'Me llamo Sam', 'es').complete, 'continuing past the frame reaches the placeholder');
  assert.equal(lit({ text: 'Mucho gusto' }, 'Mucho', 'es').reachedCount, 1);
  assert.equal(lit({ text: 'Mucho gusto' }, 'Mucho gu', 'es').reachedCount, 1, 'a word still arriving keeps the prefix');
  assert.equal(lit({ text: 'Mucho gusto' }, 'gusto', 'es').reachedCount, 0, 'mid-phrase start lights nothing');
  assert.equal(lit({ text: 'Mucho gusto' }, 'Mucho, eh, ', 'es').reachedCount, 0, 'the prefix must end the text');
  assert.equal(lit({ text: 'Adiós' }, 'adios', 'es').complete, true, 'accent folding');
  assert.equal(lit({ text: 'Πώς σας λένε;' }, 'Πως σας', 'el').reachedCount, 2, 'Greek without tonos');
  assert.equal(lit({ text: 'Πώς σας λένε;' }, 'σας λένε', 'el').reachedCount, 0);
  assert.equal(lit({ text: 'आपसे मिलकर ख़ुशी हुई' }, 'आपसे मिलकर खुशी', 'hi').reachedCount, 3, 'Hindi, nukta ignored');
  assert.equal(lit({ text: 'आपसे मिलकर ख़ुशी हुई' }, 'आपसा', 'hi').reachedCount, 0, 'Hindi vowel signs matter');
  assert.ok(lit({ text: 'मैं बोस्टन से हूँ', accept: ['से हूँ', 'से हूं'] }, 'मैं ऑस्टिन से हूं', 'hi').complete, 'Hindi trailing frame completes');
  assert.equal(lit({ text: 'お名前は何ですか' }, 'えっと、お名前は', 'ja').reachedCount, 3, 'Japanese segments');
  assert.ok(lit({ text: 'わかりません', accept: ['分かりません'] }, '分かりません', 'ja').complete, 'Japanese kanji variant');
  assert.equal(lit({ text: 'シカゴに住んでいます', accept: ['に住んでいます'] }, 'オースティンに住んで', 'ja').reachedCount, 0, 'a trailing frame never lights the name');
  assert.equal(lit({ text: '다시 한번 말씀해 주세요' }, '저 다시 한 번', 'ko').reachedCount, 2, 'Korean eojeol, spacing free');
  assert.equal(lit({ text: '다시 한번 말씀해 주세요' }, '그다시 한번', 'ko').reachedCount, 0, 'Korean needs a left boundary');
  assert.equal(lit({ text: 'Hola' }, 'Ho', 'es').reachedCount, 0, 'one-segment term: reached or not');
  // No effect on game output.
  const selection = at('es', 'greetings');
  const segments = [seg(selection, [coach('Hola'), user('Me llamo Sam'), user('Mucho', true)])];
  const beforeFollow = JSON.stringify(getSessionGame(segments));
  for (const term of vocab(selection)) lit(term, 'Mucho', 'es');
  assert.equal(JSON.stringify(getSessionGame(segments)), beforeFollow, 'follow-along never changes the game');
  assert.equal(getLessonGame(segments)!.cards[4].tier, 'unseen', 'a streaming turn that lights a card does not collect it');
}

// --- Judged task evidence (optional task judge) ---
{
  const selection = at('es', 'where-you-live');
  const key = 'es:beginner:where-you-live';
  const turn = user('Soy texano, de Austin.');
  const segments = [seg(selection, [coach('¿De dónde es usted?'), turn])];
  const turnId = `0:${turn.id}`;
  assert.equal(game(segments).tasks[1].done, false, 'free-form answer misses the card');
  const judged = getLessonGame(segments, selection, null, [{ lessonKey: key, task: 1, turnId, quote: 'de Austin' }])!;
  assert.equal(judged.tasks[1].done, true);
  assert.equal(judged.tasks[1].evidence, 'judged');
  assert.equal(judged.tasks[1].evidenceQuote, 'de Austin');
  assert.equal(judged.stars, 1);
  const event = judged.events.find(({ kind }) => kind === 'task-done')!;
  assert.equal(event.evidence, 'judged');
  assert.equal(event.quote, turn.text, 'event quote is still the verbatim learner turn');
  for (const bad of [
    { lessonKey: key, task: 1 as const, turnId, quote: 'from Austin' },
    { lessonKey: key, task: 1 as const, turnId: '0:nope', quote: 'de Austin' },
    { lessonKey: 'es:beginner:greetings', task: 1 as const, turnId, quote: 'de Austin' },
    { lessonKey: key, task: 1 as const, turnId, quote: '  ' },
  ]) assert.equal(getLessonGame(segments, selection, null, [bad])!.tasks[1].done, false, `ignored: ${JSON.stringify(bad)}`);
  // A streaming turn cannot be judged.
  const streaming = user('Soy de Austin', true);
  assert.equal(getLessonGame([seg(selection, [streaming])], selection, null, [{ lessonKey: key, task: 1, turnId: `0:${streaming.id}`, quote: 'Soy' }])!.stars, 0);
  // Card evidence wins in the same turn; deterministic and monotonic.
  const cardTurn = user('Soy de Boston');
  const both = getLessonGame([seg(selection, [cardTurn])], selection, null, [{ lessonKey: key, task: 1, turnId: `0:${cardTurn.id}`, quote: 'Soy' }])!;
  assert.equal(both.tasks[1].evidence, 'card');
  assert.deepEqual(JSON.stringify(getLessonGame(segments, selection, null, [{ lessonKey: key, task: 1, turnId, quote: 'de Austin' }])), JSON.stringify(judged), 'deterministic');
  const later = getLessonGame([seg(selection, [coach('¿De dónde es usted?'), turn, user('Vivo en Miami')])], selection, null, [{ lessonKey: key, task: 1, turnId, quote: 'de Austin' }])!;
  assert.ok(later.stars >= judged.stars && later.tasks[1].done, 'monotonic');
  assert.deepEqual(later.events.slice(0, judged.events.length).map(({ id }) => id), judged.events.map(({ id }) => id));
  assert.equal(getSessionGame(segments, null, [{ lessonKey: key, task: 1, turnId, quote: 'de Austin' }]).lessons[0].stars, 1, 'session game accepts judged evidence');
}

// --- Near-miss ("close") matches in the game ---
{
  const selection = at('es', 'greetings');
  const close = game([seg(selection, [coach('¿Cómo se llama usted?'), user('Megamo Marcos')])]);
  const card = close.cards[2];
  assert.equal(card.tier, 'said', 'close match collects the card');
  assert.equal(card.saidMatch, 'close');
  assert.equal(close.events.find(({ kind, term }) => kind === 'card-said' && term === 2)?.match, 'close');
  assert.ok(!close.events.some(({ kind }) => kind === 'card-own'), 'own needs an exact match');
  assert.ok(close.tasks[1].done, 'a close match can satisfy a task');
  const upgraded = game([seg(selection, [user('Miyamo Marcos'), coach('¡Muy bien!'), user('Me llamo Marcos')])]);
  assert.equal(upgraded.cards[2].saidMatch, 'exact', 'a later exact match upgrades the label');
  assert.equal(upgraded.cards[2].tier, 'own');
  assert.equal(upgraded.events.filter(({ kind, term }) => kind === 'card-said' && term === 2).length, 1);
  assert.equal(game([seg(selection, [coach('Megamo Marcos')])]).cards[2].tier, 'unseen', 'coach turns never near-miss');
  assert.equal(game([seg(selection, [user('Megamo Marcos', true)])]).cards[2].tier, 'unseen', 'streaming turns never near-miss');
  assert.equal(game([seg(selection, [user('Me llamo Marcos')])]).cards[2].saidMatch, 'exact');
  assert.ok(getTermFollow(vocab(selection)[2], 'Megamo Marcos', 'es', { completedLearnerTurn: true }).complete, 'follow-along completes on a completed close turn');
  assert.ok(!getTermFollow(vocab(selection)[2], 'Megamo Marcos', 'es').complete, 'never from streaming text');
}

// --- The learner's own name on name cards (lib/learner-name.ts + name frames in lib/progress.ts) ---
{
  const nameCard = (language: PracticeLanguage) => {
    const index = vocab(at(language, 'greetings')).findIndex((term) => term.nameSlot);
    assert.ok(index >= 0, `${language}: greetings has a name card with a nameSlot`);
    return index;
  };
  const saidWith = (language: PracticeLanguage, text: string, name?: string) => {
    const result = getLessonGame([seg(at(language, 'greetings'), [user(text)])], undefined, null, [], name)!;
    return result.cards[nameCard(language)];
  };
  // A learner saying the phrase with their own name counts, in all eight languages (as a recognizer would write it).
  const own: [PracticeLanguage, string, string][] = [
    ['es', 'Hola, me llamo Priya.', 'Priya'],
    ['fr', "Bonjour, je m'appelle Priya.", 'Priya'],
    ['de', 'Hallo, ich heiße Priya.', 'Priya'],
    ['pt', 'Olá, meu nome é Priya.', 'Priya'],
    ['el', 'Γεια σας, με λένε Πρίγια.', 'Priya'],
    ['hi', 'नमस्ते, मेरा नाम प्रिया है।', 'Priya'],
    ['ja', 'こんにちは。プリヤです。', 'Priya'],
    ['ko', '안녕하세요. 저는 프리야예요.', 'Priya'],
  ];
  for (const [language, text, name] of own) {
    for (const withName of [name, undefined]) {
      const card = saidWith(language, text, withName);
      assert.ok(card.firstSaidTurnId && card.saidMatch === 'exact', `${language}: "${text}" collects the name card (name ${withName ?? 'absent'})`);
    }
  }
  // ja/ko name frames: a name in the placeholder's script, or the name as typed; never the documented errors.
  assert.ok(saidWith('ja', '私はサムです', undefined).firstSaidTurnId, 'ja: 私は<katakana name>です counts');
  assert.ok(saidWith('ja', 'ジョーです', undefined).firstSaidTurnId, 'ja: the prolonged sound mark ー is part of a name');
  assert.ok(!saidWith('ja', 'サムさんです', undefined).firstSaidTurnId, 'ja: calling yourself さん (the error fixture) does not count');
  assert.ok(!saidWith('ja', 'お名前は何ですか', undefined).firstSaidTurnId, 'ja: the question card never counts as a name');
  assert.ok(!saidWith('ja', 'Samです', undefined).firstSaidTurnId && saidWith('ja', 'Samです', 'Sam').firstSaidTurnId, 'ja: a Latin-letter name counts only as the learner typed it');
  assert.ok(saidWith('ko', '저는 샘이에요', undefined).firstSaidTurnId, 'ko: consonant-final name + 이에요 counts');
  assert.ok(saidWith('ko', '저는 마리아예요', undefined).firstSaidTurnId, 'ko: vowel-final name + 예요 counts');
  assert.ok(!saidWith('ko', '저는 샘예요', undefined).firstSaidTurnId, 'ko: consonant-final name + 예요 does not count');
  assert.ok(!saidWith('ko', '저는 알렉스이에요', undefined).firstSaidTurnId, 'ko: the 알렉스이에요 error fixture does not count');
  assert.ok(saidWith('ko', '저는 Sam이에요', 'Sam').firstSaidTurnId, 'ko: the name as typed counts');
  assert.ok(!saidWith('ko', '저 샘이에요', undefined).firstSaidTurnId, 'ko: the frame needs 저는');
  // The original placeholder line still counts with a name set.
  for (const [language] of own) {
    const original = vocab(at(language, 'greetings'))[nameCard(language)].text;
    assert.ok(saidWith(language, original, 'Priya').firstSaidTurnId, `${language}: the placeholder text still counts with a name`);
  }
  // Coach turns mark "heard" through a frame too, never "said".
  const heard = getLessonGame([seg(at('ja', 'greetings'), [coach('プリヤです、と言ってみてください。')])])!;
  assert.ok(heard.cards[nameCard('ja')].heard && !heard.cards[nameCard('ja')].firstSaidTurnId, 'ja: coach modeling with the name is heard, not said');

  // Display: Latin-letter names replace the placeholder on Latin and Greek cards only.
  for (const pack of PRACTICE_LANGUAGES as readonly LanguagePack[]) {
    const index = nameCard(pack.id as PracticeLanguage);
    const base = vocab(at(pack.id as PracticeLanguage, 'greetings'))[index];
    const card = personalizeTerms(vocab(at(pack.id as PracticeLanguage, 'greetings')), 'Priya')[index];
    const shows = canShowNameOnCard(base.nameSlot!.text, 'Priya');
    assert.equal(shows, ['es', 'fr', 'de', 'pt', 'el'].includes(pack.id), `${pack.id}: name shown on card only for Latin/Greek placeholders`);
    if (shows) {
      assert.ok(card.text.includes('Priya') && !card.text.includes(base.nameSlot!.text), `${pack.id}: card shows the name`);
      assert.ok(card.english.includes('Priya'), `${pack.id}: English meaning uses the name`);
      if (base.reading) assert.ok(card.reading!.includes('Priya') && !card.reading!.includes(base.nameSlot!.reading!), `${pack.id}: reading uses the name`);
      assert.ok(card.accept!.includes(base.text), `${pack.id}: the placeholder text stays accepted`);
    } else {
      assert.equal(card.text, base.text, `${pack.id}: card keeps its placeholder (no transliteration)`);
      assert.equal(card.reading, base.reading);
    }
    // A non-Latin name never replaces a placeholder on screen.
    assert.equal(personalizeTerms(vocab(at(pack.id as PracticeLanguage, 'greetings')), 'Δημήτρης')[index].text, base.text, `${pack.id}: Greek-script name not shown on card`);
  }
  // Pure and deterministic; no name → unchanged; `$&` in a name stays literal.
  const greet = vocab(at('es', 'greetings'));
  assert.deepEqual(personalizeTerms(greet, null), greet.slice());
  assert.deepEqual(personalizeTerms(greet, '  '), greet.slice());
  assert.deepEqual(personalizeTerms(greet, 'Ana'), personalizeTerms(greet, ' Ana '));
  assert.equal(personalizeTerms(greet, 'Jo$&')[nameCard('es')].text, 'Me llamo Jo$&');
  const fixed = [seg(at('es', 'greetings'), [user('Me llamo Priya')])];
  assert.equal(JSON.stringify(getLessonGame(fixed, undefined, null, [], 'Priya')), JSON.stringify(getLessonGame(fixed, undefined, null, [], 'Priya')), 'deterministic');
  const named = getLessonGame([seg(at('es', 'greetings'), [user('Me llamo Priya')])], undefined, null, [], 'Priya')!;
  assert.equal(named.cards[nameCard('es')].text, 'Me llamo Priya', 'game cards carry the personalized text');
  assert.ok(getTermFollow(named.cards[nameCard('es')], 'Hola, me llamo Pri', 'es').reachedCount >= 2, 'follow-along lights the frame of a personalized card');
  assert.ok(getTermFollow(vocab(at('ja', 'greetings'))[nameCard('ja')], 'プリヤです', 'ja').complete, 'follow-along completes through a name frame');
  // A shared image never carries the learner's name.
  const share = getShareCard(getSessionGame([seg(at('es', 'greetings'), [user('Me llamo Priya')])], null, [], 'Priya'), '2026-11-24')!;
  assert.ok(share.lessons[0].said.includes('Me llamo Alex') && !JSON.stringify(share).includes('Priya'), 'share card uses lesson text, not the name');
}

console.log('Game engine passed: completed-turn evidence, monotonic tiers, events, tasks, scene medal, history, follow-along and learner-name cards');
