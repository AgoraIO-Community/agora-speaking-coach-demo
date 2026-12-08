'use client';
import { useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MessagesSquare } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger } from './ui/dialog';
import { SessionMetaSlotContext } from './lesson-ui';

/**
 * Session pieces placed into the practice grid: the countdown/connection meta goes
 * into the lesson bar slot, the transcript below the coach and the dock under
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
      <div className="transcript-action">
        <Dialog>
          <DialogTrigger asChild>
            <button type="button" className="transcript-toggle">
              <MessagesSquare size={15} aria-hidden="true" /> Transcript
            </button>
          </DialogTrigger>
          <DialogContent className="full-transcript-dialog">
            <DialogTitle>Conversation transcript</DialogTitle>
            <DialogDescription>Review this session. Your conversation continues while this is open.</DialogDescription>
            <div className="demo-transcript-host">{transcriptPanel}</div>
          </DialogContent>
        </Dialog>
      </div>
      <div className="demo-dock-host">{controls}</div>
      {audio}
    </section>
  );
}
