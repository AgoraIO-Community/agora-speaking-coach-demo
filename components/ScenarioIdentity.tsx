'use client';

import Image from 'next/image';
import type { MouseEventHandler } from 'react';
import { ThemeToggle } from './ThemeToggle';
import { Activity, ArrowUpRight, CircleHelp, Code2, MessageSquare } from 'lucide-react';
import { Button } from './ui/button';
import { DialogTrigger } from './ui/dialog';
import type { ScenarioPresentation } from '@/lib/presentation';

const recipeUrl = process.env.NEXT_PUBLIC_RECIPE_URL;
export function ScenarioIdentity({
  scenario,
  onInspect,
  onFeedback,
  onBuild,
}: {
  scenario: ScenarioPresentation;
  onInspect: () => void;
  onFeedback: () => void;
  onBuild: MouseEventHandler<HTMLButtonElement>;
}) {
  return (
    <header className="app-header">
      <a className="demo-skip" href="#main-content">
        Skip to main content
      </a>
      <div className="brand">
        <a
          className="brand-logo"
          href="https://www.agora.io/en/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Agora website (opens in a new tab)"
        >
          <Image src="/agora-logo.svg" alt="Agora" width={70} height={24} priority />
        </a>
        <span className="brand-divider" aria-hidden="true" />
        <div className="brand-identity">
          <h1>{scenario.name}</h1>
          <p>{scenario.purpose}</p>
        </div>
      </div>
      <nav className="header-actions" aria-label="Demo tools">
        <ThemeToggle />
        <DialogTrigger asChild>
          <Button variant="ghost" size="sm" aria-label="Open FAQ" title="FAQ">
            <CircleHelp data-icon="inline-start" />
            <span className="header-action-label">FAQ</span>
          </Button>
        </DialogTrigger>
        <Button variant="ghost" size="sm" onClick={onInspect} aria-label="Open Inspector" title="Inspector">
          <Activity data-icon="inline-start" />
          <span className="header-action-label">Inspector</span>
        </Button>
        <Button variant="ghost" size="sm" onClick={onBuild} aria-label="Open Build guide" title="Build">
          <Code2 data-icon="inline-start" /><span className="header-action-label">Build</span>
        </Button>
        <Button variant="ghost" size="sm" onClick={onFeedback} aria-label="Share feedback" title="Feedback">
          <MessageSquare data-icon="inline-start" />
          <span className="header-action-label">Feedback</span>
        </Button>
        {recipeUrl ? (
        <Button asChild variant="ghost" size="sm">
          <a
            href={recipeUrl}
            target="_blank"
            rel="noopener"
            referrerPolicy="origin"
            aria-label="View Recipe (opens in a new tab)"
            title="View Recipe"
          >
            <ArrowUpRight data-icon="inline-start" aria-hidden="true" />
            <span className="header-action-label">View Recipe</span>
          </a>
        </Button>
        ) : null}
      </nav>
    </header>
  );
}
