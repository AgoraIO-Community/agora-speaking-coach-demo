import type { ReactNode } from 'react';
import { SessionMetaSlotContext } from './lesson-ui';

/**
 * App main area, sized to the viewport on desktop. `ready` is the landing view,
 * `session` the practice stage grid (bar, coach, transcript, dock, words) and `ended` the recap.
 */
export function ConversationWorkspace({
  children,
  mode,
  bar,
  stage,
  rail,
  label,
  metaSlot = null,
}: {
  children: ReactNode;
  mode: 'ready' | 'session' | 'ended';
  bar?: ReactNode;
  stage?: ReactNode;
  rail?: ReactNode;
  label: string;
  metaSlot?: HTMLElement | null;
}) {
  return (
    <main id="main-content" className={`app-main app-main-${mode}`} aria-label={label}>
      <SessionMetaSlotContext.Provider value={metaSlot}>
        {bar}
        {stage}
        {children}
        {rail ? <aside className="rail-host">{rail}</aside> : null}
      </SessionMetaSlotContext.Provider>
    </main>
  );
}
