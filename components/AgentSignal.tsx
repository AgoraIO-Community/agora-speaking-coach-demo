'use client';

import { useEffect, useRef } from 'react';
import type { AgentSignalSnapshot } from '@/lib/agent-signal';
import { smoothAudioLevel } from '@/lib/agent-signal';

/**
 * The coach's voice orb. A morphing gradient blob with a small face whose motion
 * follows the real agent state; speaking and listening read the measured level
 * from `activity.levelSource` (remote coach audio or the local microphone).
 * Read-only: it never touches tracks. Paused or reduced motion draws one still frame.
 */
const PALETTE = {
  violet: '#7C5CFF',
  pink: '#FF5C8A',
  orange: '#FF9A3C',
  yellow: '#FFD23F',
  mint: '#3DE0A6',
  sky: '#4CC9F0',
};

export function AgentSignal({
  activity,
  paused,
  /** Element that receives `--voice-level` (0–1) for the mic ring. */
  levelTarget,
  className,
}: {
  activity: AgentSignalSnapshot;
  paused: boolean;
  levelTarget?: () => HTMLElement | null;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const current = useRef({ activity, paused, levelTarget });
  const wake = useRef<() => void>(() => {});
  useEffect(() => {
    current.current = { activity, paused, levelTarget };
    wake.current();
  }, [activity, paused, levelTarget]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const ctx = context;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let last = 0;
    let clock = 0;
    let level = 0;
    let mix = 1; // 0 → 1 transition after a state change
    let visible = true;
    let width = 0;
    let height = 0;
    let previousState = current.current.activity.state;
    let blinkAt = 3.2;

    function blob(cx: number, cy: number, radius: number, wobble: number, t: number) {
      const points = 120;
      ctx.beginPath();
      for (let i = 0; i <= points; i++) {
        const a = (i / points) * Math.PI * 2;
        const r =
          radius *
          (1 +
            wobble *
              (0.55 * Math.sin(3 * a + t * 1.3) +
                0.3 * Math.sin(5 * a - t * 1.7 + 1.2) +
                0.15 * Math.sin(2 * a + t * 0.9 + 2.4)));
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }

    function eyes(cx: number, cy: number, radius: number, state: string, t: number, still: boolean) {
      const gap = radius * 0.3;
      let dx = 0;
      let dy = -radius * 0.06;
      if (state === 'listening') dy = radius * 0.02;
      if (state === 'thinking') {
        dx = radius * 0.08;
        dy = -radius * 0.16;
      }
      const w = radius * 0.13;
      let h = radius * 0.24;
      if (!still && state !== 'ended' && state !== 'error') {
        if (t > blinkAt + 0.14) blinkAt = t + 2.6 + ((t * 7.3) % 2.2);
        if (t >= blinkAt) h *= 0.12;
      }
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.96)';
      ctx.strokeStyle = 'rgba(255,255,255,0.96)';
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(2, radius * 0.07);
      for (const side of [-1, 1]) {
        const x = cx + side * gap + dx;
        const y = cy + dy;
        if (state === 'speaking') {
          // Happy, squinting arcs.
          ctx.beginPath();
          ctx.arc(x, y + w * 0.6, w * 1.05, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        } else if (state === 'ended') {
          ctx.beginPath();
          ctx.arc(x, y - w * 0.4, w * 1.0, Math.PI * 0.15, Math.PI * 0.85);
          ctx.stroke();
        } else {
          const eh = state === 'error' ? h * 0.6 : h;
          ctx.beginPath();
          ctx.ellipse(x, y, w, Math.max(w * 0.25, eh / 2), 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    function draw(now: number, staticFrame = false) {
      frame = 0;
      const elapsed = last ? Math.min(0.07, (now - last) / 1000) : 1 / 60;
      last = now;
      const { activity: snapshot, paused: isPaused, levelTarget: target } = current.current;
      const still = staticFrame || isPaused || reduced.matches;
      if (!still) clock += elapsed;
      const state = snapshot.state;
      if (state !== previousState) {
        mix = 0;
        previousState = state;
      }
      mix = Math.min(1, mix + elapsed * 3);
      let measured = 0;
      if (!still && (state === 'speaking' || (state === 'listening' && snapshot.micEnabled))) {
        try {
          measured = snapshot.levelSource?.getVolumeLevel() ?? 0;
        } catch {
          /* A track can disappear during teardown. */
        }
      }
      level = still ? 0 : smoothAudioLevel(measured, level, elapsed);
      const ringTarget = target?.();
      if (ringTarget) ringTarget.style.setProperty('--voice-level', (state === 'listening' ? level : 0).toFixed(3));

      const ratio = Math.min(2, window.devicePixelRatio || 1);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const size = Math.min(width, height);
      const cx = width / 2;
      const cy = height / 2;
      const t = clock;
      const muted = state === 'error' || state === 'ended';
      let radius = size * 0.29;
      let wobble = 0.02;
      let spin = -2.2 + t * 0.35;
      if (state === 'idle') {
        radius *= 1 + 0.03 * Math.sin(t * 1.4);
        wobble = 0.022;
      } else if (state === 'connecting') {
        radius *= 0.86 + 0.02 * Math.sin(t * 3);
        wobble = 0.02;
      } else if (state === 'listening') {
        radius *= 0.97 + level * 0.08;
        wobble = 0.03 + level * 0.08;
      } else if (state === 'thinking') {
        radius *= 0.95;
        wobble = 0.05;
        spin = t * 1.6;
      } else if (state === 'speaking') {
        radius *= 1 + level * 0.14 + 0.02 * Math.sin(t * 6);
        wobble = 0.05 + level * 0.1;
      } else {
        wobble = 0.015;
      }
      const intro = 0.9 + 0.1 * mix;
      radius *= intro;

      // Glow behind the blob.
      const glow = ctx.createRadialGradient(cx, cy, radius * 0.4, cx, cy, radius * 1.75);
      glow.addColorStop(0, muted ? 'rgba(140,130,190,0.28)' : 'rgba(255,92,138,0.38)');
      glow.addColorStop(0.5, muted ? 'rgba(120,110,170,0.10)' : 'rgba(124,92,255,0.22)');
      glow.addColorStop(1, 'rgba(20,16,43,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      // Listening: ripples pulling inward and a ring that follows the mic level.
      if (state === 'listening') {
        for (let i = 0; i < 3; i++) {
          const p = still ? i / 3 : (t * 0.45 + i / 3) % 1;
          const r = radius * (1.75 - p * 0.65);
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(76,201,240,${(0.08 + p * 0.38) * mix})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(cx, cy, radius * (1.12 + level * 0.35), 0, Math.PI * 2);
        ctx.strokeStyle = snapshot.micEnabled ? PALETTE.pink : 'rgba(184,178,218,0.5)';
        ctx.lineWidth = 3 + level * 4;
        ctx.stroke();
      }

      // Connecting: dots orbiting the blob.
      if (state === 'connecting') {
        for (let i = 0; i < 3; i++) {
          const a = t * 2.4 + (i * Math.PI * 2) / 3;
          const r = radius * 1.35;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, size * 0.018 + i * 1.2, 0, Math.PI * 2);
          ctx.fillStyle = [PALETTE.yellow, PALETTE.sky, PALETTE.mint][i];
          ctx.fill();
        }
      }

      // Speaking: a ring of waveform bars dancing around the blob.
      if (state === 'speaking') {
        const bars = 56;
        for (let i = 0; i < bars; i++) {
          const a = (i / bars) * Math.PI * 2 - Math.PI / 2;
          const n = 0.5 + 0.5 * Math.sin(i * 1.7 + t * 7) * Math.sin(i * 0.6 - t * 3.1);
          const len = radius * (0.06 + (still ? 0.12 : n * (0.08 + level * 0.42)));
          const r0 = radius * 1.18;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
          ctx.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len));
          const hue = i / bars;
          ctx.strokeStyle = hue < 0.33 ? PALETTE.yellow : hue < 0.66 ? PALETTE.pink : PALETTE.sky;
          ctx.globalAlpha = 0.85 * mix;
          ctx.lineWidth = Math.max(2, size * 0.011);
          ctx.lineCap = 'round';
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // The blob itself: rotating violet → pink → orange gradient.
      blob(cx, cy, radius, wobble, t);
      // Linear gradient whose direction slowly rotates: violet → pink → orange.
      const dx = Math.cos(spin) * radius * 1.1;
      const dy = Math.sin(spin) * radius * 1.1;
      const fill = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
      const stops = muted ? ['#5C567E', '#7A7499', '#8D86B0'] : [PALETTE.violet, PALETTE.pink, PALETTE.orange];
      stops.forEach((color, index) => fill.addColorStop(index / (stops.length - 1), color));
      ctx.fillStyle = fill;
      ctx.fill();

      // Thinking: a swirling shimmer over the surface.
      if (state === 'thinking') {
        ctx.save();
        blob(cx, cy, radius, wobble, t);
        ctx.clip();
        for (let i = 0; i < 2; i++) {
          ctx.beginPath();
          ctx.arc(cx, cy, radius * (0.55 + i * 0.25), t * 4 + i * 2, t * 4 + i * 2 + 1.6);
          ctx.strokeStyle = 'rgba(255,255,255,0.35)';
          ctx.lineWidth = radius * 0.12;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
        ctx.restore();
      }

      // Glossy highlight for depth.
      const shine = ctx.createRadialGradient(
        cx - radius * 0.35,
        cy - radius * 0.45,
        radius * 0.05,
        cx - radius * 0.2,
        cy - radius * 0.25,
        radius * 1.05,
      );
      shine.addColorStop(0, 'rgba(255,255,255,0.55)');
      shine.addColorStop(0.35, 'rgba(255,255,255,0.08)');
      shine.addColorStop(1, 'rgba(255,255,255,0)');
      blob(cx, cy, radius, wobble, t);
      ctx.fillStyle = shine;
      ctx.fill();

      eyes(cx, cy, radius, state, t, still);

      if (
        visible &&
        !document.hidden &&
        !still &&
        (mix < 1 || !muted)
      )
        frame = requestAnimationFrame(draw);
    }

    function schedule() {
      if (!visible || current.current.paused || reduced.matches) {
        cancelAnimationFrame(frame);
        frame = 0;
        draw(performance.now(), true);
        return;
      }
      if (!frame && !document.hidden) {
        last = 0;
        frame = requestAnimationFrame(draw);
      }
    }
    function refresh() {
      width = canvas!.clientWidth;
      height = canvas!.clientHeight;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas!.width = Math.round(width * ratio);
      canvas!.height = Math.round(height * ratio);
      cancelAnimationFrame(frame);
      frame = 0;
      draw(performance.now(), true);
      schedule();
    }
    const resize = new ResizeObserver(refresh);
    resize.observe(canvas);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    });
    intersection.observe(canvas);
    document.addEventListener('visibilitychange', schedule);
    reduced.addEventListener('change', schedule);
    wake.current = schedule;
    refresh();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      intersection.disconnect();
      document.removeEventListener('visibilitychange', schedule);
      reduced.removeEventListener('change', schedule);
      wake.current = () => {};
      current.current.levelTarget?.()?.style.removeProperty('--voice-level');
    };
  }, []);
  return <canvas ref={canvasRef} className={className ?? 'voice-orb-canvas'} aria-hidden="true" />;
}
