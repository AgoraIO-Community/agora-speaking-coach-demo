'use client';

import type { MouseEventHandler, ReactNode } from 'react';
import { Mic, MicOff, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { GlassSurface } from '@/components/glass-surface';
import { Status, type VoiceState } from '@/components/status';

import { cn } from '@/lib/utils';
import type { MicrophoneState } from '@/lib/agent-signal';

export interface VoiceDockProps {
  state: VoiceState;
  microphoneState: MicrophoneState;
  disabled?: boolean;
  ending?: boolean;
  micPending?: boolean;
  onToggleVoice: () => void;
  onEnd: () => void;
  /** Optional: renders a Build entry in the dock when provided. */
  onBuild?: MouseEventHandler<HTMLButtonElement>;
  devices: ReactNode;
  className?: string;
}
export function VoiceDock({
  state,
  microphoneState,
  disabled = false,
  ending = false,
  micPending = false,
  onToggleVoice,
  onEnd,
  onBuild,
  devices,
  className,
}: VoiceDockProps) {
  const micEnabled = microphoneState === 'on';
  const micReady = micEnabled || microphoneState === 'muted';
  const micLabel = micReady ? (micEnabled ? 'Mute microphone' : 'Unmute microphone') : 'Microphone';
  return (
    <GlassSurface
      className={cn('ag-voice-dock', className)}
      data-voice-state={state}
      role="group"
      aria-label="Voice session controls"
      material="liquid"
    >
      {devices}
      <div className="ag-dock-copy" role="status">
        <Status state={state} />
        <span className="ag-caption">
          {ending
            ? 'Ending conversation…'
            : microphoneState === 'waiting'
              ? 'Allow microphone access to speak.'
              : microphoneState === 'unavailable'
                ? 'Microphone unavailable. Check browser permissions.'
                : micEnabled ? 'Your microphone is on' : 'Your microphone is off'}
        </span>
      </div>
      <div className="ag-action-row">
        {onBuild ? (
          <div className="ag-dock-build" data-recipe-build="">
            <Button variant="outline" onClick={onBuild}>Build Now</Button>
          </div>
        ) : null}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              size="icon"
              aria-label={micLabel}
              disabled={disabled || !micReady || ending || micPending || state === 'ended'}
              aria-pressed={micReady ? micEnabled : undefined}
              onClick={onToggleVoice}
            >
              {micEnabled ? (
                <Mic data-icon="inline-start" />
              ) : (
                <MicOff data-icon="inline-start" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {micLabel}
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              size="icon"
              variant="ghost"
              className="ag-dock-end"
              disabled={ending || state === 'ended'}
              aria-label="End conversation"
              onClick={onEnd}
            >
              <X data-icon="inline-start" aria-hidden="true" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>End conversation</TooltipContent>
        </Tooltip>
      </div>
    </GlassSurface>
  );
}
