'use client';

import { ConversationPanel } from './agent-ui/conversation-panel';
import type { VoiceState } from './status';
import { HighlightedText, useLessonTerms } from './lesson-ui';
import { getScenarioPresentation } from '@/lib/presentation';

type TranscriptMessage = {
  turn_id?: string | number;
  uid: number;
  text?: string;
  createdAt?: number;
};
type Props = {
  messageList: TranscriptMessage[];
  currentInProgressMessage: TranscriptMessage | null;
  agentUID: string;
  state?: VoiceState;
  hidden?: boolean;
};

export function QuickstartTranscriptPanel({
  messageList,
  currentInProgressMessage,
  agentUID,
  state = 'ready',
  hidden,
}: Props) {
  const lessonTerms = useLessonTerms();
  const messages = currentInProgressMessage
    ? [...messageList, currentInProgressMessage]
    : messageList;
  return (
    <ConversationPanel
      id="it-transcript"
      hidden={hidden}
      name={getScenarioPresentation().name}
      pending={!!currentInProgressMessage}
      voiceState={state}
      className="demo-conversation"
      emptyText="Say hello to start — your coach will guide you."
      renderText={
        lessonTerms
          ? (text) => <HighlightedText text={text} terms={lessonTerms.terms} language={lessonTerms.language} />
          : undefined
      }
      messages={messages.map((message) => ({
        id: `${message.uid}-${message.turn_id ?? message.createdAt ?? 'current'}`,
        role: String(message.uid) === agentUID ? 'agent' : 'user',
        text: message.text?.trim() || '…',
        createdAt: message.createdAt,
        streaming: message === currentInProgressMessage,
      }))}
    />
  );
}
