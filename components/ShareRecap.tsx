'use client';

import { useEffect, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import type { ShareCard } from '@/lib/game';

const W = 1080;
const H = 1350;
const FONT = "ui-rounded, 'SF Pro Rounded', 'Helvetica Neue', system-ui, 'Noto Sans', 'Kohinoor Devanagari', 'Noto Sans Devanagari', 'Hiragino Sans', 'Noto Sans CJK JP', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
const TONES = ['#7C5CFF', '#FF5C8A', '#FFD23F', '#3DE0A6', '#4CC9F0'];
const INK = ['#FFFFFF', '#1A1238', '#1A1238', '#1A1238', '#1A1238'];

function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, lit: boolean) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  ctx.closePath();
  if (lit) {
    ctx.fillStyle = '#FFD23F';
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(184,178,218,0.6)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Draws the share card (no quotes, no feedback, no score) onto a canvas, in the browser only. */
export function renderShareCard(card: ShareCard, appName: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#1E1647');
  bg.addColorStop(1, '#14102B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  for (const [x, y, r, color] of [
    [140, 120, 520, 'rgba(124,92,255,0.45)'],
    [980, 420, 480, 'rgba(255,92,138,0.28)'],
    [420, 1320, 560, 'rgba(76,201,240,0.22)'],
  ] as const) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'rgba(20,16,43,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }
  // Orb
  const orb = ctx.createLinearGradient(820, 90, 1000, 270);
  orb.addColorStop(0, '#7C5CFF');
  orb.addColorStop(0.5, '#FF5C8A');
  orb.addColorStop(1, '#FF9A3C');
  ctx.fillStyle = orb;
  ctx.beginPath();
  ctx.arc(910, 180, 90, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  for (const x of [880, 940]) {
    ctx.beginPath();
    ctx.arc(x, 186, 14, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#B8B2DA';
  ctx.font = `700 34px ${FONT}`;
  ctx.fillText(appName, 80, 120);
  ctx.fillStyle = '#FFD23F';
  ctx.font = `800 96px ${FONT}`;
  ctx.fillText(card.nativeName, 80, 230);
  ctx.fillStyle = '#F7F5FF';
  ctx.font = `700 40px ${FONT}`;
  ctx.fillText(`${card.languageName} · ${new Date(`${card.date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}`, 80, 290);

  let y = 380;
  card.lessons.slice(0, 3).forEach((lesson) => {
    const top = y;
    ctx.fillStyle = '#F7F5FF';
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText(lesson.title, 100, top + 72, W - 200);
    for (let i = 0; i < 3; i++) star(ctx, 124 + i * 62, top + 122, 26, i < lesson.stars);
    if (lesson.sceneMedal) {
      ctx.fillStyle = '#FFC93C';
      ctx.beginPath();
      ctx.arc(124 + 3 * 62 + 8, top + 122, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1A1238';
      ctx.font = `800 26px ${FONT}`;
      ctx.fillText('M', 124 + 3 * 62 - 2, top + 132);
    }
    // Collected expressions as pills.
    let x = 100;
    let row = top + 168;
    ctx.font = `800 38px ${FONT}`;
    lesson.said.forEach((text, index) => {
      const w = ctx.measureText(text).width + 48;
      if (x + w > W - 100) {
        x = 100;
        row += 76;
      }
      ctx.fillStyle = TONES[index % TONES.length];
      roundRect(ctx, x, row, w, 60, 30);
      ctx.fill();
      ctx.fillStyle = INK[index % INK.length];
      ctx.fillText(text, x + 24, row + 43);
      x += w + 16;
    });
    if (!lesson.said.length) {
      ctx.fillStyle = '#B8B2DA';
      ctx.font = `600 34px ${FONT}`;
      ctx.fillText('Practiced out loud — words coming next time', 100, row + 42);
    }
    const height = row + 60 - top + 40;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = 'rgba(39,30,92,0.85)';
    roundRect(ctx, 60, top, W - 120, height, 36);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(179,163,255,0.4)';
    ctx.lineWidth = 3;
    roundRect(ctx, 60, top, W - 120, height, 36);
    ctx.stroke();
    y = top + height + 30;
  });

  const said = card.lessons.reduce((sum, lesson) => sum + lesson.said.length, 0);
  const stars = card.lessons.reduce((sum, lesson) => sum + lesson.stars, 0);
  const statY = Math.max(y + 40, H - 300);
  [[String(said), said === 1 ? 'word collected' : 'words collected', '#3DE0A6'], [String(stars), stars === 1 ? 'task star' : 'task stars', '#FFD23F']].forEach(([value, label, color], index) => {
    const x = 80 + index * 470;
    ctx.fillStyle = color;
    roundRect(ctx, x, statY, 440, 170, 40);
    ctx.fill();
    ctx.fillStyle = '#1A1238';
    ctx.font = `800 96px ${FONT}`;
    ctx.fillText(value, x + 40, statY + 105);
    ctx.font = `800 36px ${FONT}`;
    ctx.fillText(label, x + 40, statY + 148);
  });
  ctx.fillStyle = '#B8B2DA';
  ctx.font = `600 30px ${FONT}`;
  ctx.fillText('Collected from the recognized transcript. Not a score.', 80, H - 70);
  return canvas;
}

/** Share recap: renders the card to a PNG locally and offers download or the system share sheet. Nothing is uploaded. */
export function ShareRecap({ card, appName }: { card: ShareCard; appName: string }) {
  const [open, setOpen] = useState(false);
  const [png, setPng] = useState<{ url: string; blob: Blob } | null>(null);

  useEffect(() => {
    if (!open) return;
    let url = '';
    renderShareCard(card, appName).toBlob((blob) => {
      if (!blob) return;
      url = URL.createObjectURL(blob);
      setPng({ url, blob });
    }, 'image/png');
    return () => {
      if (url) URL.revokeObjectURL(url);
      setPng(null);
    };
  }, [open, card, appName]);

  const fileName = `speaking-practice-${card.date}.png`;
  const file = png ? new File([png.blob], fileName, { type: 'image/png' }) : null;
  const canShare = !!file && typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [file] });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className="share-button">
          <Share2 aria-hidden="true" /> Share recap
        </button>
      </DialogTrigger>
      <DialogContent className="share-dialog">
        <DialogHeader>
          <DialogTitle>Share your practice</DialogTitle>
          <DialogDescription>
            Your lessons, stars and collected words. No quotes, feedback or scores. Made in your browser; nothing is
            uploaded.
          </DialogDescription>
        </DialogHeader>
        <div className="share-preview">
          {png ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={png.url} alt="Share card preview: your lessons, stars and collected words" />
          ) : (
            <p>Drawing your card…</p>
          )}
        </div>
        <div className="share-actions">
          {png ? (
            <Button asChild>
              <a href={png.url} download={fileName}>
                <Download data-icon="inline-start" /> Download PNG
              </a>
            </Button>
          ) : null}
          {canShare && file ? (
            <Button variant="outline" onClick={() => void navigator.share({ files: [file], title: appName }).catch(() => {})}>
              <Share2 data-icon="inline-start" /> Share…
            </Button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
