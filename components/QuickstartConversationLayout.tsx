'use client';
import { useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MessagesSquare } from 'lucide-react';
import { SessionMetaSlotContext } from './lesson-ui';

/**
 * Session pieces placed into the practice grid: the countdown/connection meta goes
 * into the lesson bar slot, the transcript into the chat panel and the dock under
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
      <div className="panel chat-panel">
        <h2 className="chat-title">
          <MessagesSquare aria-hidden="true" /> Conversation
        </h2>
        <div className="demo-transcript-host">{transcriptPanel}</div>
      </div>
      <div className="demo-dock-host">{controls}</div>
      {audio}
    </section>
  );
}
