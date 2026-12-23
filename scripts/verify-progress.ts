import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Agent } from 'agora-agents';
import { NextRequest } from 'next/server';
import type { InspectionMessage } from '../lib/inspection';
import { getLesson, lessonKey, type LessonSelection } from '../lib/lessons';
import { getScenarioPrompt, parseReviewTerms, PROGRESS_TOOL_NAME } from '../lib/agent-config';
import { BADGES, BADGE_IDS, awardBadges } from '../lib/badges';
import { getSessionGame, getShareCard, mergeHistory, type GameSegment } from '../lib/game';
import { EMPTY_HISTORY, mergeHistories, parseHistory, practiceWeek, reviewTermsFor, type LocalHistory } from '../lib/history';
import { HISTORY_STORAGE_KEY, clearHistory, loadHistory, loadLearnerName, localDay, saveHistory, saveLearnerName, type StorageLike } from '../lib/local-history';
import { syncHistory } from '../lib/progress-sync';
import { createFileStore, createMemoryStore, createProgressStore, setProgressStoreForTests, type ProgressStore } from '../lib/progress-store';
import { LEARNER_COOKIE } from '../lib/learner-identity';
import {
  buildProgressTool, clearSessionProgress, getCoachToolsConfig, readSessionProgress, registerSession, signSessionToken,
  updateSessionProgress, verifySessionToken,
} from '../lib/coach-tools';
import { buildJudgeInstruction, groundJudged, prepareJudgeInput } from '../lib/task-judge';

let seq = 0;
const user = (text: string): InspectionMessage => ({ id: 'u' + ++seq, role: 'user', text });
const coach = (text: string): InspectionMessage => ({ id: 'a' + ++seq, role: 'agent', text });
const at = (language: LessonSelection['language'], lessonId: LessonSelection['lessonId']): LessonSelection => ({ language, level: 'beginner', lessonId });
const seg = (selection: LessonSelection, messages: InspectionMessage[], mode: GameSegment['mode'] = 'practice'): GameSegment => ({ selection, messages, mode });
const fullLesson = (selection: LessonSelection) => seg(selection, getLesson(selection).vocabulary.flatMap((term) => [coach('Next one.'), user(term.text)]));
const memoryStorage = (): StorageLike & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => { data.set(key, value); }, removeItem: (key) => { data.delete(key); } };
};

// --- History built from sessions; badges; share card ---
const es = at('es', 'greetings');
const sessionA = getSessionGame([fullLesson(es)]);
const historyA = mergeHistory(null, sessionA, 1_000, '2026-11-20');
assert.equal(historyA.version, 2);
assert.equal(historyA.lessons[lessonKey(es)].bestStars, 3);
assert.ok('first-words' in historyA.badges && 'full-set' in historyA.badges, 'first words and full set');
assert.ok(!('unit-done' in historyA.badges) && !('two-language-hello' in historyA.badges));
const historyB = mergeHistory(historyA, getSessionGame([fullLesson(at('es', 'where-you-live')), fullLesson(at('ja', 'greetings'))]), 2_000, '2026-11-21');
assert.ok('unit-done' in historyB.badges, 'both lessons of a unit at 3 stars');
assert.ok('two-language-hello' in historyB.badges, 'first card of the first lesson in two languages');
assert.equal(historyB.badges['first-words'], 1_000, 'badges keep their first earned time');
// Fixed it ×3 and Brought back ×5 and Scene stealer.
const [yo, buenos] = getLesson(es).errors;
const fixes = getSessionGame([seg(es, [user(yo.learner), user(yo.corrected), user(buenos.learner), user(buenos.corrected)]), seg(at('fr', 'asking-for-help'), [user('Je ne comprends'), user('Je ne comprends pas')])]);
const historyC = mergeHistory(historyB, fixes, 3_000, '2026-11-22');
assert.ok('fixed-it-3' in historyC.badges, 'three fixed fixtures');
assert.ok(!('brought-back-5' in historyC.badges));
const again = getSessionGame([fullLesson(es)], historyC);
assert.equal(again.lessons[0].cards.filter(({ tier }) => tier === 'again').length, 6);
const historyD = mergeHistory(historyC, again, 4_000, '2026-11-23');
assert.ok('brought-back-5' in historyD.badges, 'five again cards');
const scene = getSessionGame([seg(at('ko', 'ordering'), getLesson(at('ko', 'ordering')).taskTerms.map((indices) => user(getLesson(at('ko', 'ordering')).vocabulary[indices[0]].text)), 'scene')]);
const historyE = mergeHistory(historyD, scene, 5_000, '2026-11-23');
assert.ok('scene-stealer' in historyE.badges);
assert.deepEqual(historyE.practiceDays, ['2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23'], 'days deduped and sorted');
// Never revoked: merging an empty session or awarding again keeps everything.
assert.deepEqual(mergeHistory(historyE, getSessionGame([]), 6_000, '2026-11-24'), historyE);
assert.deepEqual(awardBadges(historyE, 9_999).badges, historyE.badges);
assert.equal(BADGES.length, 7);
// Share card: collected expressions and stars only.
const share = getShareCard(getSessionGame([seg(es, [user(yo.learner), user('Hola, me llamo Sam')])]), '2026-11-24')!;
assert.equal(share.languageName, 'Spanish');
assert.deepEqual(share.lessons[0].said, ['Hola', 'Me llamo Alex']);
assert.ok(!JSON.stringify(share).includes(yo.learner) && !JSON.stringify(share).includes('Sam'), 'share card has no transcript quotes');
assert.deepEqual(Object.keys(share).sort(), ['date', 'languageName', 'lessons', 'nativeName']);
assert.deepEqual(Object.keys(share.lessons[0]).sort(), ['said', 'sceneMedal', 'stars', 'title']);
assert.equal(getShareCard(getSessionGame([seg(es, [coach('Hola')])]), '2026-11-24'), null);

// --- mergeHistories: commutative, idempotent, associative, monotonic ---
const samples = [EMPTY_HISTORY, historyA, historyB, historyC, historyE, mergeHistory(null, again, 7_000, '2026-11-25')];
for (const a of samples) {
  assert.deepEqual(mergeHistories(a, a), mergeHistories(a, EMPTY_HISTORY), 'idempotent');
  for (const b of samples) {
    const ab = mergeHistories(a, b);
    assert.deepEqual(ab, mergeHistories(b, a), 'commutative');
    for (const c of samples.slice(0, 3)) assert.deepEqual(mergeHistories(ab, c), mergeHistories(a, mergeHistories(b, c)), 'associative');
    for (const [key, lesson] of Object.entries(a.lessons)) {
      assert.ok(ab.lessons[key].bestStars >= lesson.bestStars && (!lesson.sceneMedal || ab.lessons[key].sceneMedal));
      for (const index of Object.keys(lesson.cards)) assert.ok(ab.lessons[key].cards[Number(index)], 'cards never disappear');
    }
    for (const id of Object.keys(a.badges)) assert.ok(ab.badges[id] <= a.badges[id], 'badges kept, earliest time');
  }
}

// --- parseHistory and local storage ---
assert.ok(parseHistory(historyE, 'strict', BADGE_IDS).ok, 'own history passes strict validation');
assert.deepEqual((parseHistory(JSON.parse(JSON.stringify(historyE)), 'strict', BADGE_IDS) as { history: LocalHistory }).history, historyE, 'round trip');
const v1 = { version: 1, lessons: { 'es:beginner:greetings': { bestStars: 2, sceneMedal: false, cards: { 0: { tier: 'said', firstSessionAt: 1, lastSessionAt: 2 } }, lastPracticedAt: 2 } }, practiceDays: ['2026-01-01'], badges: {} };
const migrated = parseHistory(v1, 'lenient', BADGE_IDS);
assert.ok(migrated.ok && migrated.history.version === 2 && migrated.history.lessons['es:beginner:greetings'].fixed.length === 0, 'v1 migrates to v2');
for (const [bad, problem] of [
  [{ ...v1, version: 9 }, /version/],
  [{ ...v1, lessons: { 'xx:beginner:greetings': v1.lessons['es:beginner:greetings'] } }, /unknown lesson/],
  [{ ...v1, lessons: { 'es:beginner:greetings': { ...v1.lessons['es:beginner:greetings'], cards: { 9: { tier: 'said', firstSessionAt: 1, lastSessionAt: 1 } } } } }, /card/],
  [{ ...v1, lessons: { 'es:beginner:greetings': { ...v1.lessons['es:beginner:greetings'], cards: { 0: { tier: 'gold', firstSessionAt: 1, lastSessionAt: 1 } } } } }, /card/],
  [{ ...v1, badges: { 'top-of-class': 1 } }, /badge/],
  [{ ...v1, practiceDays: ['yesterday'] }, /day/],
  [{ ...v1, practiceDays: Array.from({ length: 1000 }, () => '2026-01-01') }, /practice days/],
  ['nope', /object/],
] as const) {
  const result = parseHistory(bad, 'strict', BADGE_IDS);
  assert.ok(!result.ok && problem.test(result.error), `strict rejects: ${JSON.stringify(problem)}`);
}
const clamped = parseHistory({ ...v1, lessons: { 'es:beginner:greetings': { ...v1.lessons['es:beginner:greetings'], bestStars: 99, lastPracticedAt: -5 } } }, 'strict', BADGE_IDS);
assert.ok(clamped.ok && clamped.history.lessons['es:beginner:greetings'].bestStars === 3 && clamped.history.lessons['es:beginner:greetings'].lastPracticedAt === 0, 'numbers clamped');
const storage = memoryStorage();
assert.deepEqual(loadHistory(storage), EMPTY_HISTORY, 'missing → empty');
assert.deepEqual(loadHistory(null), EMPTY_HISTORY, 'no storage (SSR) → empty');
storage.setItem(HISTORY_STORAGE_KEY, '{corrupt');
assert.deepEqual(loadHistory(storage), EMPTY_HISTORY, 'corrupt → empty');
storage.setItem(HISTORY_STORAGE_KEY, JSON.stringify({ version: 0, lessons: [] }));
assert.deepEqual(loadHistory(storage), EMPTY_HISTORY, 'old/unknown version → empty');
storage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(v1));
assert.equal(loadHistory(storage).lessons['es:beginner:greetings'].bestStars, 2, 'v1 loads migrated');
assert.ok(saveHistory(historyE, storage));
assert.deepEqual(loadHistory(storage), historyE, 'save/load round trip');
assert.ok(!/Sam|quote|Me llamo Alex/.test(storage.data.get(HISTORY_STORAGE_KEY)!), 'stores derived facts only');
assert.equal(saveHistory(historyE, null), false);
assert.equal(saveHistory({ ...historyE, practiceDays: Array.from({ length: 5000 }, (_, i) => `2026-01-${i}`) }, storage), false, 'size cap');
clearHistory(storage);
assert.equal(storage.data.size, 0);
// The learner's display name shares the key, survives history saves, is not part of LocalHistory and clears with progress.
assert.equal(loadLearnerName(storage), null, 'no name saved');
assert.equal(loadLearnerName(null), null, 'no storage (SSR) → no name');
assert.ok(saveLearnerName('  Ana \n María ', storage));
assert.equal(loadLearnerName(storage), 'Ana María', 'name saved normalized');
assert.deepEqual(loadHistory(storage), EMPTY_HISTORY, 'a name alone leaves history empty');
assert.ok(saveHistory(historyE, storage));
assert.equal(loadLearnerName(storage), 'Ana María', 'saving history keeps the name');
assert.deepEqual(loadHistory(storage), historyE, 'the name is not part of LocalHistory (never synced to the server)');
assert.ok(!('learnerName' in loadHistory(storage)));
assert.ok(saveLearnerName('Δημήτρης', storage));
assert.deepEqual(loadHistory(storage), historyE, 'saving the name keeps history');
assert.equal(storage.data.size, 1, 'one localStorage key for history and name');
assert.ok(saveLearnerName('', storage));
assert.equal(loadLearnerName(storage), null, 'empty name removes it');
assert.deepEqual(loadHistory(storage), historyE);
storage.setItem(HISTORY_STORAGE_KEY, JSON.stringify({ ...historyE, learnerName: 42 }));
assert.equal(loadLearnerName(storage), null, 'invalid saved name → none');
storage.setItem(HISTORY_STORAGE_KEY, '{corrupt');
assert.equal(loadLearnerName(storage), null, 'corrupt → none');
saveLearnerName('Priya', storage);
clearHistory(storage);
assert.equal(loadLearnerName(storage), null, 'clearing saved progress clears the name');
assert.equal(storage.data.size, 0);
assert.equal(localDay(Date.UTC(2026, 10, 24, 3), 'America/Los_Angeles'), '2026-11-23', 'local day in an IANA zone');
assert.equal(localDay(Date.UTC(2026, 10, 24, 3), 'America/New_York'), '2026-11-23');
assert.match(localDay(), /^\d{4}-\d{2}-\d{2}$/);

// --- practiceWeek: seven days ending today, totals only ---
const week = practiceWeek({ ...EMPTY_HISTORY, practiceDays: ['2026-02-27', '2026-03-01', '2026-03-02', '2025-12-31'] }, '2026-03-02');
assert.deepEqual(week.days.map(({ day }) => day), ['2026-02-24', '2026-02-25', '2026-02-26', '2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02']);
assert.deepEqual(week.days.map(({ practiced }) => practiced), [false, false, false, true, false, true, true]);
assert.equal(week.daysThisWeek, 3);
assert.equal(week.totalDays, 4);
assert.ok(!('streak' in week));

// --- review_terms ---
assert.deepEqual(reviewTermsFor(historyA, es), [0, 1, 2, 3, 4, 5]);
assert.deepEqual(reviewTermsFor(EMPTY_HISTORY, es), []);
assert.deepEqual(parseReviewTerms(undefined, es), []);
assert.deepEqual(parseReviewTerms([3, 1, 3], es), [1, 3]);
for (const bad of ['1', [1.5], [-1], [6], [0, 1, 2, 3, 4, 5, 0], null, [{}]]) assert.equal(typeof parseReviewTerms(bad, es), 'string', `rejects ${JSON.stringify(bad)}`);
{
  const base = getScenarioPrompt(es);
  assert.equal(getScenarioPrompt(es, 'practice', {}), base, 'no options → byte-identical');
  assert.equal(getScenarioPrompt(es, 'practice', { reviewTerms: [] }), base, 'empty review → byte-identical');
  const withReview = getScenarioPrompt(es, 'practice', { reviewTerms: [1, 4] });
  const block = withReview.slice(withReview.indexOf('# Review from an earlier session'), withReview.indexOf('# Honest feedback'));
  const vocabulary = getLesson(es).vocabulary;
  assert.ok(block.includes(vocabulary[1].text) && block.includes(vocabulary[4].text));
  for (const index of [0, 2, 3, 5]) assert.ok(!block.includes(vocabulary[index].text), 'only the listed expressions');
  assert.match(block, /in a previous session \(from their own past transcripts\)/);
  assert.match(block, /Never claim more about their past sessions than that/);
  assert.equal(getScenarioPrompt(es, 'scene', { reviewTerms: [1, 4] }), getScenarioPrompt(es, 'scene'), 'never in scene mode');
  const tool = getScenarioPrompt(es, 'practice', { coachTool: true });
  assert.ok(tool.includes(`call the ${PROGRESS_TOOL_NAME} tool`) && /rely on your own judgement/.test(tool) && /Never read numbers/.test(tool));
  assert.equal(getScenarioPrompt(es, 'scene', { coachTool: true }), getScenarioPrompt(es, 'scene'));
}

async function main() {
  // --- Store adapters ---
  for (const store of [createMemoryStore(2), createFileStore(fs.mkdtempSync(path.join(os.tmpdir(), 'coach-progress-')))]) {
    const id = 'A'.repeat(32);
    assert.equal(await store.get(id), null);
    await store.put(id, historyE);
    assert.deepEqual(await store.get(id), historyE, `${store.kind}: round trip`);
    for (const bad of ['../../etc/passwd', 'short', 'a/b'.repeat(10), '.'.repeat(30)]) {
      await assert.rejects(store.get(bad), /Invalid learner id/, `${store.kind}: path-safe id`);
      await assert.rejects(store.put(bad, historyE), /Invalid learner id/);
    }
    await assert.rejects(store.put(id, { ...historyE, practiceDays: Array.from({ length: 4000 }, () => '2026-01-01') }), /size cap/, `${store.kind}: size cap`);
    await store.delete(id);
    assert.equal(await store.get(id), null);
  }
  {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'coach-progress-'));
    const store = createFileStore(directory);
    await Promise.all(Array.from({ length: 10 }, (_, index) => store.put('B'.repeat(32), { ...historyA, practiceDays: [`2026-01-${String(index + 1).padStart(2, '0')}`] })));
    assert.deepEqual(fs.readdirSync(directory), ['B'.repeat(32) + '.json'], 'atomic writes leave no temporary files');
    assert.ok(parseHistory(JSON.parse(fs.readFileSync(path.join(directory, 'B'.repeat(32) + '.json'), 'utf8')), 'strict', BADGE_IDS).ok, 'file is always whole');
    const memory = createMemoryStore(2);
    for (const name of ['C', 'D', 'E']) await memory.put(name.repeat(32), historyA);
    assert.equal(await memory.get('C'.repeat(32)), null, 'memory cap drops the oldest learner');
  }
  assert.equal(createProgressStore({}), null, 'off by default');
  assert.equal(createProgressStore({ PROGRESS_STORE: 'memory' })!.kind, 'memory');
  assert.equal(createProgressStore({ PROGRESS_STORE: 'file', PROGRESS_STORE_DIR: os.tmpdir() })!.kind, 'file');
  assert.throws(() => createProgressStore({ PROGRESS_STORE: 'postgres' }), /Unsupported PROGRESS_STORE/);

  // --- /api/progress ---
  const route = await import('../app/api/progress/route');
  const call = async (method: 'GET' | 'PUT' | 'DELETE', body?: unknown, cookie?: string) => {
    const headers = new Headers({ 'Content-Type': 'application/json' });
    if (cookie) headers.set('cookie', `${LEARNER_COOKIE}=${cookie}`);
    const request = new NextRequest('http://localhost/api/progress', { method, headers, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
    const response = await route[method](request);
    return { status: response.status, json: await response.json() as Record<string, unknown>, setCookie: response.headers.get('set-cookie') ?? '' };
  };
  const saved = { store: process.env.PROGRESS_STORE, dir: process.env.PROGRESS_STORE_DIR };
  try {
    delete process.env.PROGRESS_STORE;
    setProgressStoreForTests(undefined);
    assert.deepEqual((await call('GET')).json, { enabled: false }, 'off by default');
    assert.equal((await call('PUT', { history: historyA })).status, 404, 'writes are 404 when off');
    assert.equal((await call('DELETE')).status, 404);

    process.env.PROGRESS_STORE = 'memory';
    setProgressStoreForTests(undefined);
    const first = await call('GET');
    assert.deepEqual(first.json, { enabled: true, history: null });
    const cookie = /speaking_coach_learner=([^;]+)/.exec(first.setCookie)?.[1];
    assert.ok(cookie && /HttpOnly/i.test(first.setCookie) && /SameSite=lax/i.test(first.setCookie), 'httpOnly SameSite=Lax cookie minted');
    const put = await call('PUT', { history: historyA }, cookie);
    assert.equal(put.status, 200);
    assert.equal(put.setCookie, '', 'existing cookie is reused');
    // A second browser copy merges instead of overwriting.
    const other = await call('PUT', { history: mergeHistory(null, getSessionGame([fullLesson(at('el', 'ordering'))]), 9_000, '2026-11-24') }, cookie);
    const mergedServer = other.json.history as LocalHistory;
    assert.ok(mergedServer.lessons['es:beginner:greetings'] && mergedServer.lessons['el:beginner:ordering'], 'two browsers never lose progress');
    assert.deepEqual((await call('GET', undefined, cookie)).json.history, mergedServer);
    // Untrusted payloads are validated strictly.
    for (const [body, status] of [
      [{ history: { ...historyA, lessons: { 'zz:beginner:greetings': historyA.lessons['es:beginner:greetings'] } } }, 400],
      [{ history: { ...historyA, badges: { forged: 1 } } }, 400],
      [{ history: 'x' }, 400],
      ['not json', 400],
      [JSON.stringify({ history: { ...historyA, padding: 'x'.repeat(40_000) } }), 413],
    ] as const) assert.equal((await call('PUT', body, cookie)).status, status, `rejects ${String(status)}`);
    // syncHistory: merged answer, or the local copy unchanged on failure.
    const fakeFetch = (async (_url: unknown, init?: RequestInit) => {
      const request = new NextRequest('http://localhost/api/progress', { method: 'PUT', body: init?.body as string, headers: { cookie: `${LEARNER_COOKIE}=${cookie}` } });
      return route.PUT(request);
    }) as typeof fetch;
    const synced = await syncHistory(historyA, fakeFetch);
    assert.ok(synced.lessons['el:beginner:ordering'], 'sync returns the merged history');
    assert.deepEqual(await syncHistory(historyA, (async () => { throw new TypeError('offline'); }) as typeof fetch), historyA, 'offline → local');
    assert.deepEqual(await syncHistory(historyA, (async () => Response.json({ enabled: false })) as typeof fetch), historyA, 'off → local');
    assert.deepEqual(await syncHistory(historyA, (async () => new Response('x', { status: 500 })) as typeof fetch), historyA, 'error → local');
    // Store failure is non-fatal.
    const broken: ProgressStore = { kind: 'memory', get: async () => { throw new Error('disk'); }, put: async () => { throw new Error('disk'); }, delete: async () => { throw new Error('disk'); } };
    setProgressStoreForTests(broken);
    const failedGet = await call('GET', undefined, cookie);
    assert.equal(failedGet.status, 200);
    assert.equal(failedGet.json.history, null);
    assert.ok(failedGet.json.error);
    const failedPut = await call('PUT', { history: historyA }, cookie);
    assert.equal(failedPut.status, 200);
    assert.ok(failedPut.json.error && failedPut.json.history === null, 'PUT failure is non-fatal');
    setProgressStoreForTests(undefined);
    process.env.PROGRESS_STORE = 'bogus';
    assert.equal((await call('GET')).status, 200, 'misconfigured store is reported, not thrown');
    process.env.PROGRESS_STORE = 'memory';
    setProgressStoreForTests(undefined);
    assert.deepEqual((await call('DELETE', undefined, cookie)).json, { enabled: true, history: null });
  } finally {
    if (saved.store === undefined) delete process.env.PROGRESS_STORE; else process.env.PROGRESS_STORE = saved.store;
    if (saved.dir === undefined) delete process.env.PROGRESS_STORE_DIR; else process.env.PROGRESS_STORE_DIR = saved.dir;
    setProgressStoreForTests(undefined);
  }

  // --- Experimental coach tool: config, tokens, session progress, invite serialization ---
  assert.equal(getCoachToolsConfig({}), null, 'off by default');
  assert.equal(getCoachToolsConfig({ NEXT_COACH_TOOLS: '1', NEXT_AGORA_APP_CERTIFICATE: 'c' }), null, 'needs a public base URL');
  assert.equal(getCoachToolsConfig({ NEXT_PUBLIC_BASE_URL: 'https://x.example', NEXT_AGORA_APP_CERTIFICATE: 'c' }), null, 'needs NEXT_COACH_TOOLS=1');
  assert.equal(getCoachToolsConfig({ NEXT_COACH_TOOLS: '1', NEXT_PUBLIC_BASE_URL: 'ftp://x', NEXT_AGORA_APP_CERTIFICATE: 'c' }), null);
  const config = getCoachToolsConfig({ NEXT_COACH_TOOLS: '1', NEXT_PUBLIC_BASE_URL: 'https://coach.example.ngrok.app/', NEXT_TOOL_TOKEN_SECRET: 'tool-secret' })!;
  assert.deepEqual(config, { baseUrl: 'https://coach.example.ngrok.app', secret: 'tool-secret' });
  const now = Date.now();
  const token = signSessionToken('s', 'tool', 'chan', now + 60_000);
  assert.ok(verifySessionToken('s', 'tool', 'chan', token, now));
  assert.ok(!verifySessionToken('s', 'browser', 'chan', token, now), 'purposes are not interchangeable');
  assert.ok(!verifySessionToken('s', 'tool', 'other', token, now), 'bound to the channel');
  assert.ok(!verifySessionToken('t', 'tool', 'chan', token, now), 'wrong secret');
  assert.ok(!verifySessionToken('s', 'tool', 'chan', token, now + 61_000), 'expires');
  assert.ok(!verifySessionToken('s', 'tool', 'chan', token.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')), now), 'tampered');
  assert.ok(!verifySessionToken('s', 'tool', 'chan', `${now + 9e9}.${token.split('.')[1]}`, now), 'extended expiry fails');
  const tool = buildProgressTool(config, 'chan 1', token);
  assert.equal(tool.type, 'function');
  assert.equal(tool.function.name, PROGRESS_TOOL_NAME);
  assert.deepEqual(tool.function.parameters, { type: 'object', properties: {} });
  assert.equal(tool.server.method, 'GET');
  assert.equal(tool.server.url, 'https://coach.example.ngrok.app/api/session-progress?channel=chan%201');
  assert.deepEqual(tool.server.headers, { Authorization: `Bearer ${token}` });
  assert.equal(tool.server.body, undefined, 'GET tools have no body');
  assert.ok(tool.server.timeout_ms! >= 1000 && tool.server.timeout_ms! <= 100000);
  assert.ok(!Object.values(tool.server.headers!).some((value) => value.includes('{{args.')), 'no args placeholders in headers');
  clearSessionProgress();
  const ko = at('ko', 'ordering');
  registerSession('chan', ko, now + 60_000, now);
  assert.ok(updateSessionProgress('chan', [true, false, false], [1, 99, -1], now));
  assert.ok(updateSessionProgress('chan', [false, true, false], [2], now));
  assert.deepEqual(readSessionProgress('chan', now), { tasks_done: [true, true, false], all_tasks_done: false, expressions_said: [getLesson(ko).vocabulary[1].text, getLesson(ko).vocabulary[2].text] }, 'monotonic, in-range only');
  assert.equal(readSessionProgress('chan', now + 61_000), null, 'TTL expiry');
  assert.equal(updateSessionProgress('nobody', [true, true, true], [], now), false);

  const envKeys = ['NEXT_OPENAI_API_KEY', 'NEXT_LLM_PROVIDER', 'NEXT_PUBLIC_AGORA_APP_ID', 'NEXT_AGORA_APP_CERTIFICATE', 'NEXT_GEMINI_API_KEY', 'NEXT_COACH_TOOLS', 'NEXT_PUBLIC_BASE_URL', 'NEXT_TOOL_TOKEN_SECRET', 'NEXT_TASK_JUDGE'] as const;
  const savedEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
  const originalCreate = Agent.prototype.createSession;
  let captured: Agent | null = null;
  let capturedOptions: Parameters<typeof originalCreate>[0] | null = null;
  Agent.prototype.createSession = (function (this: Agent, options: Parameters<typeof originalCreate>[0]) {
    captured = this;
    capturedOptions = options;
    return { start: async () => 'agent-1' };
  }) as unknown as typeof Agent.prototype.createSession;
  try {
    process.env.NEXT_PUBLIC_AGORA_APP_ID = '0123456789abcdef0123456789abcdef';
    process.env.NEXT_AGORA_APP_CERTIFICATE = 'fedcba9876543210fedcba9876543210';
    process.env.NEXT_GEMINI_API_KEY = 'synthetic-gemini-key';
    process.env.NEXT_OPENAI_API_KEY = 'synthetic-openai-key';
    process.env.NEXT_LLM_PROVIDER = 'openai';
    // The speak tool always needs the public URL; the progress tool additionally needs NEXT_COACH_TOOLS=1.
    process.env.NEXT_PUBLIC_BASE_URL = 'https://coach.example.ngrok.app';
    delete process.env.NEXT_COACH_TOOLS; delete process.env.NEXT_TOOL_TOKEN_SECRET;
    const { POST: invite } = await import('../app/api/invite-agent/route');
    const start = async (body: Record<string, unknown>) => {
      const response = await invite(new NextRequest('http://localhost/api/invite-agent', { method: 'POST', body: JSON.stringify({ requester_id: '42', channel_name: 'tool-chan', practice_language: 'es', level: 'beginner', lesson_id: 'greetings', ...body }) }));
      const agent = captured as unknown as Agent;
      return { status: response.status, json: await response.json() as Record<string, unknown>, agent };
    };
    type ToolShape = ReturnType<typeof buildProgressTool>;
    const serialized = (agent: Agent) => JSON.parse(JSON.stringify({ instructions: agent.instructions, llm: agent.llm })) as { instructions?: string; llm: { tools?: ToolShape[] } };
    const toolNames = (shape: ReturnType<typeof serialized>) => (shape.llm.tools ?? []).map((entry) => entry.function.name);
    const progressToolOf = (shape: ReturnType<typeof serialized>) => shape.llm.tools!.find((entry) => entry.function.name === PROGRESS_TOOL_NAME)!;
    const off = await start({});
    const offShape = serialized(off.agent);
    assert.equal(off.status, 200);
    assert.deepEqual(toolNames(offShape), ['speak'], 'progress tool off: only the speak tool');
    assert.equal(offShape.instructions, getScenarioPrompt(es), 'progress tool off: prompt unchanged');
    assert.equal(off.json.progress_token, undefined);
    // review_terms
    const reviewed = await start({ review_terms: [2, 0] });
    assert.equal(serialized(reviewed.agent).instructions, getScenarioPrompt(es, 'practice', { reviewTerms: [0, 2] }));
    for (const bad of [[7], 'x', [0, 0.5], [1, 2, 3, 4, 5, 0, 1]]) {
      const rejected = await start({ review_terms: bad });
      assert.equal(rejected.status, 400, `review_terms ${JSON.stringify(bad)}`);
      assert.match(String(rejected.json.error), /review_terms/);
    }
    // Tool mode on.
    process.env.NEXT_COACH_TOOLS = '1';
    process.env.NEXT_PUBLIC_BASE_URL = 'https://coach.example.ngrok.app';
    const on = await start({});
    const onShape = serialized(on.agent);
    assert.deepEqual(toolNames(onShape), ['speak', PROGRESS_TOOL_NAME]);
    // v3 function-tool names: letters and digits only, starting with a letter.
    assert.match(PROGRESS_TOOL_NAME, /^[A-Za-z][A-Za-z0-9]{0,63}$/, 'progress tool name must be a valid v3 tool name');
    // Run the real agora-agents v3 serializer on the tool-mode agent with an intercepted transport.
    const v3Starts: { agent: { pipeline: { llm: { tools?: { name: string; server?: { url?: string } }[] } } } }[] = [];
    const fetchBeforeV3 = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      assert.ok(new URL(url).pathname.endsWith('/sessions/ephemeral'), 'only the v3 start request is expected');
      v3Starts.push(JSON.parse(String(init?.body)));
      return Response.json({ agent_session_id: 'agent-v3', status: 'running', create_ts: 1 }, { status: 201 });
    };
    try {
      assert.equal(await originalCreate.call(on.agent, capturedOptions!).start(), 'agent-v3', 'the v3 serializer accepts the tool-mode agent');
    } finally {
      globalThis.fetch = fetchBeforeV3;
    }
    assert.equal(v3Starts.length, 1);
    assert.deepEqual(v3Starts[0].agent.pipeline.llm.tools?.map((entry) => entry.name), ['speak', PROGRESS_TOOL_NAME], 'v3 wire carries both tools');
    assert.equal(v3Starts[0].agent.pipeline.llm.tools?.[1].server?.url, 'https://coach.example.ngrok.app/api/session-progress?channel=tool-chan');
    const sentTool = progressToolOf(onShape);
    assert.equal(sentTool.server.url, 'https://coach.example.ngrok.app/api/session-progress?channel=tool-chan');
    assert.equal(onShape.instructions, getScenarioPrompt(es, 'practice', { coachTool: true }));
    assert.ok(typeof on.json.progress_token === 'string' && typeof on.json.progress_expires_at === 'number');
    const toolToken = bearerOf(sentTool.server.headers!.Authorization);
    assert.notEqual(toolToken, on.json.progress_token, 'browser and tool tokens differ');
    const scene = serialized((await start({ mode: 'scene' })).agent);
    assert.deepEqual(toolNames(scene), ['speak'], 'no progress tool in scene mode');

    // /api/session-progress with the real tokens.
    const progressRoute = await import('../app/api/session-progress/route');
    const browserPut = (auth: string, body: unknown) => progressRoute.PUT(new NextRequest('http://localhost/api/session-progress', { method: 'PUT', headers: { authorization: auth }, body: JSON.stringify(body) }));
    const toolGet = (auth: string, channel = 'tool-chan') => progressRoute.GET(new NextRequest(`http://localhost/api/session-progress?channel=${channel}`, { headers: { authorization: auth } }));
    // A scene start does not register; restart practice so the channel is registered.
    const restarted = await start({});
    const browserToken = String(restarted.json.progress_token);
    const liveToolToken = bearerOf(progressToolOf(serialized(restarted.agent)).server.headers!.Authorization);
    assert.equal((await browserPut(`Bearer ${browserToken}`, { channel: 'tool-chan', tasks: [true, false, true], said: [0] })).status, 200);
    assert.equal((await browserPut(`Bearer ${liveToolToken}`, { channel: 'tool-chan', tasks: [true, true, true], said: [] })).status, 401, 'tool token cannot write');
    assert.equal((await browserPut(`Bearer ${browserToken}`, { channel: 'other', tasks: [true, true, true], said: [] })).status, 401, 'token bound to channel');
    assert.equal((await browserPut(`Bearer ${browserToken}`, { channel: 'tool-chan', tasks: [true], said: [] })).status, 400);
    const read = await toolGet(`Bearer ${liveToolToken}`);
    assert.deepEqual(await read.json(), { tasks_done: [true, false, true], all_tasks_done: false, expressions_said: ['Hola'] });
    assert.equal((await toolGet(`Bearer ${browserToken}`)).status, 401, 'browser token cannot read as the tool');
    assert.equal((await toolGet('Bearer nope')).status, 401);
    delete process.env.NEXT_COACH_TOOLS;
    assert.equal((await toolGet(`Bearer ${liveToolToken}`)).status, 404, 'route is 404 when tool mode is off');
  } finally {
    Agent.prototype.createSession = originalCreate;
    for (const key of envKeys) if (savedEnv[key] === undefined) delete process.env[key]; else process.env[key] = savedEnv[key];
  }

  // --- Task judge ---
  const turns = [{ id: '0:u1', text: 'Soy de Austin, Texas.' }, { id: '0:u2', text: 'Vivo en la ciudad de Miami.' }];
  assert.deepEqual(groundJudged({ judged: [
    { task: 1, turnId: '0:u1', quote: 'Soy de Austin' },
    { task: 0, turnId: '0:u2', quote: 'I live in Miami' }, // fabricated quote
    { task: 0, turnId: '0:u9', quote: 'Vivo en' }, // unknown turn
    { task: 2, turnId: '0:u1', quote: 'Soy' }, // closed task
    { task: 1, turnId: '0:u2', quote: 'Vivo' }, // duplicate task
    { task: 5, turnId: '0:u1', quote: 'Soy' },
  ] }, turns, [0, 1]), [{ task: 1, turnId: '0:u1', quote: 'Soy de Austin' }]);
  assert.deepEqual(groundJudged('garbage', turns, [0]), []);
  assert.equal(prepareJudgeInput('x', [0]), null);
  assert.equal(prepareJudgeInput(turns, [0, 7]), null);
  assert.equal(prepareJudgeInput(Array.from({ length: 40 }, (_, index) => ({ id: `0:${index}`, text: 'x'.repeat(900) })), [0])!.turns.length, 12, 'input capped');
  const instruction = buildJudgeInstruction('Spanish', getLesson(at('es', 'where-you-live')), [1]);
  assert.match(instruction, /Never judge pronunciation/);
  assert.match(instruction, /When unsure, say no/);
  assert.ok(instruction.includes(getLesson(at('es', 'where-you-live')).prompts[1]) && !instruction.includes(getLesson(at('es', 'where-you-live')).prompts[0]), 'only open tasks');
  const judgeRoute = await import('../app/api/judge-tasks/route');
  const judge = async (body: unknown) => (await judgeRoute.POST(new Request('http://localhost/api/judge-tasks', { method: 'POST', body: JSON.stringify(body) }))).json();
  const judgeBody = { practice_language: 'es', level: 'beginner', lesson_id: 'where-you-live', turns, open_tasks: [1] };
  const savedJudge = { flag: process.env.NEXT_TASK_JUDGE, key: process.env.NEXT_GEMINI_API_KEY };
  const originalFetch = globalThis.fetch;
  let fetches = 0;
  try {
    delete process.env.NEXT_TASK_JUDGE;
    globalThis.fetch = (async () => { fetches++; return Response.json({}); }) as typeof fetch;
    assert.deepEqual(await judge(judgeBody), { available: false }, 'off by default');
    assert.equal(fetches, 0, 'no model call when off');
    process.env.NEXT_TASK_JUDGE = '1';
    process.env.NEXT_GEMINI_API_KEY = 'synthetic-gemini-key';
    globalThis.fetch = (async () => { fetches++; return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ judged: [{ task: 1, turnId: '0:u1', quote: 'Soy de Austin' }, { task: 1, turnId: '0:u1', quote: 'invented' }] }) }] } }] }); }) as typeof fetch;
    assert.deepEqual(await judge(judgeBody), { available: true, judged: [{ task: 1, turnId: '0:u1', quote: 'Soy de Austin' }] });
    for (const failure of [async () => new Response('quota', { status: 429 }), async () => Response.json({ candidates: [] }), async () => { throw new TypeError('down'); }]) {
      globalThis.fetch = failure as typeof fetch;
      assert.equal((await judge(judgeBody)).available, false, 'failure → unavailable');
    }
    assert.equal((await judgeRoute.POST(new Request('http://localhost/api/judge-tasks', { method: 'POST', body: JSON.stringify({ ...judgeBody, lesson_id: 'weather' }) }))).status, 400);
  } finally {
    globalThis.fetch = originalFetch;
    if (savedJudge.flag === undefined) delete process.env.NEXT_TASK_JUDGE; else process.env.NEXT_TASK_JUDGE = savedJudge.flag;
    if (savedJudge.key === undefined) delete process.env.NEXT_GEMINI_API_KEY; else process.env.NEXT_GEMINI_API_KEY = savedJudge.key;
  }
}

const bearerOf = (header: string) => header.replace(/^Bearer /, '');

main()
  .then(() => console.log('Saved progress, badges, review, stores, progress route, experimental coach tool and task judge passed'))
  .catch((error) => { console.error(error); process.exitCode = 1; });
