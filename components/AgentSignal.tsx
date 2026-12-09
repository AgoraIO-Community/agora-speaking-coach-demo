'use client';

import { useEffect } from 'react';
import type { AgentSignalSnapshot } from '@/lib/agent-signal';
import { smoothAudioLevel } from '@/lib/agent-signal';

/** Existing Agora artwork follows session state; the dock ring uses measured audio only. */
export function AgentSignal({ activity, paused, levelTarget, celebrating = false }: {
  activity: AgentSignalSnapshot;
  paused: boolean;
  levelTarget?: () => HTMLElement | null;
  celebrating?: boolean;
}) {
  const { state, micEnabled, levelSource } = activity;
  useEffect(() => {
    const target = levelTarget?.();
    if (!target) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let last = 0;
    let level = 0;
    function draw(now: number) {
      const raw = levelSource?.getVolumeLevel() ?? 0;
      level = smoothAudioLevel(raw, level, last ? (now - last) / 1000 : 1 / 60);
      last = now;
      target?.style.setProperty('--voice-level', level.toFixed(3));
      frame = requestAnimationFrame(draw);
    }
    function schedule() {
      cancelAnimationFrame(frame);
      target?.style.removeProperty('--voice-level');
      last = 0;
      level = 0;
      if (!paused && !reduced.matches && !document.hidden && levelSource &&
          (state === 'speaking' || (state === 'listening' && micEnabled))) {
        frame = requestAnimationFrame(draw);
      }
    }
    schedule();
    document.addEventListener('visibilitychange', schedule);
    reduced.addEventListener('change', schedule);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', schedule);
      reduced.removeEventListener('change', schedule);
      target.style.removeProperty('--voice-level');
    };
  }, [state, micEnabled, levelSource, paused, levelTarget]);
  const talking = state === 'speaking';
  const thinking = state === 'thinking' || state === 'connecting';
  const neutral = state === 'error' || state === 'ended';
  return (
    <div className="coach-mascot" data-state={state} data-paused={paused} data-celebrating={celebrating} aria-hidden="true">
      <span className="mascot-halo" />
      {/* Original Agora wordmark geometry; animate facial groups within one SVG rig. */}
      <svg className="mascot-art mascot-vector" viewBox="230 180 330 370" xmlns="http://www.w3.org/2000/svg">
        <g fill="#0094C6"><ellipse cx="335" cy="522" rx="34" ry="12" /><ellipse cx="440" cy="522" rx="34" ry="12" /></g>
        <g fill="#00C2FF"><circle cx="381" cy="381" r="127" /><path d="M455 280 Q470 256 509 254 L509 509 Q470 507 455 482 Z" /></g>
        <circle cx="381" cy="381" r="70" fill="#FFFFFF" />
        <g className="mascot-eyes" fill="#0B1F3A">
          <ellipse cx={thinking ? 361 : 358} cy={thinking ? 365 : 368} rx="10" ry="14" />
          <ellipse cx={thinking ? 407 : 404} cy={thinking ? 365 : 368} rx="10" ry="14" />
          <g fill="#FFFFFF"><circle cx={thinking ? 365 : 362} cy="362" r="3.5" /><circle cx={thinking ? 411 : 408} cy="362" r="3.5" /></g>
        </g>
        {talking ? <ellipse className="mascot-speaking-mouth" cx="381" cy="406" rx="14" ry="10" fill="#0B1F3A" />
          : <path d={neutral ? 'M368 404 L394 404' : thinking ? 'M370 408 L398 402' : 'M360 400 Q381 420 402 400'} fill="none" stroke="#0B1F3A" strokeWidth="7" strokeLinecap="round" />}
        {!neutral ? <g fill="#FF8FA8" opacity="0.6"><circle cx="340" cy="398" r="9" /><circle cx="422" cy="398" r="9" /></g> : null}
      </svg>
      {thinking ? <span className="mascot-thoughts"><i /><i /><i /></span> : null}
    </div>
  );
}
