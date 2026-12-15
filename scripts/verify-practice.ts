import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NextRequest } from 'next/server';

async function main() {
const dir = mkdtempSync(join(tmpdir(), 'coach-practice-'));
process.env.SCENARIO_DB_PATH = join(dir, 'practice.sqlite');
try {
  const { GET, POST } = await import('../app/api/practice/route');
  const initial = await GET(new NextRequest('http://localhost/api/practice'));
  const cookie = initial.headers.get('set-cookie')!.split(';')[0];
  const make = (body: unknown, c = cookie) => new NextRequest('http://localhost/api/practice', { method: 'POST', headers: { cookie: c, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const sample = { language: 'fr', lessonId: 'restaurant', phraseIndex: 0, selfRating: 'practice', confirmationId: '7a5a1523-5670-4c66-ad04-9e124cbc11d2' };
  assert.equal((await POST(make({ ...sample, optIn: false }))).status, 400);
  assert.equal((await POST(make({ ...sample, optIn: true, language: 'zh' }))).status, 400);
  assert.equal((await POST(make({ ...sample, optIn: true }))).status, 200);
  assert.equal((await POST(make({ ...sample, optIn: true }))).status, 200);
  assert.equal((await POST(make({ ...sample, optIn: true, selfRating: 'comfortable' }))).status, 409);
  const read = await GET(new NextRequest('http://localhost/api/practice', { headers: { cookie } }));
  const data = await read.json();
  assert.equal(data.records.length, 1);
  assert.equal(data.records[0].lesson_id, 'fr:restaurant');
  const other = await GET(new NextRequest('http://localhost/api/practice'));
  assert.equal((await other.json()).records.length, 0);
  console.log('Opt-in multilingual practice persistence and browser isolation passed.');
} finally { rmSync(dir, { recursive: true, force: true }); }

}
void main();
