'use client';
import { useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SessionMetaSlotContext } from './lesson-ui';

/**
 * Session pieces placed into the practice grid: the countdown/connection meta goes
 * into the lesson bar slot, the single transcript below the coach and the dock under
 * the coach. The section uses `display: contents` so each part joins the grid.
 */
export function QuickstartConversationLayout({
  statusPanel,
  transcriptPanel,
  controls,
  audio,
  feedback,
}: {
  statusPanel: ReactNode;
  transcriptPanel: ReactNode;
  controls: ReactNode;
  audio: ReactNode;
  feedback?: ReactNode;
}) {
  const metaSlot = useContext(SessionMetaSlotContext);
  return (
    <section className="demo-session" aria-label="Voice conversation">
      {metaSlot ? createPortal(statusPanel, metaSlot) : <div className="demo-session-heading">{statusPanel}</div>}
      <div className="demo-session-feedback">{feedback}</div>
      <div className="practice-transcript" aria-label="Live transcript">
        <div className="demo-transcript-host">{transcriptPanel}</div>
      </div>
      <div className="demo-dock-host">{controls}</div>
      {audio}
    </section>
  );
}
