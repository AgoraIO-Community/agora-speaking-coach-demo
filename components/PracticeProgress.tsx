'use client';
import { useRef, useState } from 'react';
import type { PracticeLanguage } from '@/lib/lessons';

export function PracticeProgress({ language, lessonId, phrases }: { language: PracticeLanguage; lessonId: string; phrases: readonly { expression: string; english: string }[] }) {
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [selfRating, setSelfRating] = useState('practice');
  const saveInFlight = useRef(false);
  const lastAttempt = useRef<{ payload: string; confirmationId: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [optIn, setOptIn] = useState(false);
  const [status, setStatus] = useState('');
  const [history, setHistory] = useState<{ lesson_id: string; phrase_id: string; self_rating: string }[]>([]);
  async function load() {
    const response = await fetch('/api/practice', { cache: 'no-store' });
    if (!response.ok) throw new Error('Could not load practice history.');
    const data = await response.json();
    setHistory(data.records);
  }
  async function save() {
    if (!optIn || saveInFlight.current) return;
    saveInFlight.current = true;
    setSaving(true);

    try {
      const request = { language, lessonId, phraseIndex, selfRating, optIn };
      const payload = JSON.stringify(request);
      if (lastAttempt.current?.payload !== payload) {
        lastAttempt.current = { payload, confirmationId: crypto.randomUUID() };
      }
      await load();
      const response = await fetch('/api/practice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...request, confirmationId: lastAttempt.current.confirmationId }),
      });
      if (!response.ok) throw new Error('Could not save practice. Please try again.');
      lastAttempt.current = null;
      setOptIn(false);
      setStatus('Self-rating saved in this sandbox.');
      try {
        await load();
      } catch {
        setStatus('Self-rating saved. Load practice history to refresh the list.');
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not save practice.');
    } finally {
      saveInFlight.current = false;
      setSaving(false);
    }
  }
  return <section aria-label="Optional practice progress">
    <p>Optional self-rating. This is not pronunciation or proficiency assessment.</p>
    <label>Phrase <select value={phraseIndex} onChange={e => setPhraseIndex(Number(e.target.value))}>{phrases.map((phrase, index) => <option key={phrase.expression} value={index}>{phrase.expression}</option>)}</select></label>{' '}
    <label>My rating <select value={selfRating} onChange={e => setSelfRating(e.target.value)}><option value="practice">Keep practicing</option><option value="comfortable">Comfortable</option></select></label>{' '}
    <label><input type="checkbox" checked={optIn} onChange={e => setOptIn(e.target.checked)} /> Save this self-rating in the sandbox</label>{' '}
    <button type="button" disabled={!optIn || saving} onClick={save}>{saving ? "Saving…" : "Save practice"}</button>{' '}
    <button type="button" disabled={saving} onClick={() => load().then(() => setStatus('Practice history loaded.')).catch(() => setStatus('Could not load practice history.'))}>Load practice history</button>
    <p role="status">{status}</p>
    {history.length > 0 && <ul>{history.map((item, index) => <li key={index}>{item.lesson_id} · phrase {Number(item.phrase_id) + 1} · {item.self_rating}</li>)}</ul>}
  </section>;
}
