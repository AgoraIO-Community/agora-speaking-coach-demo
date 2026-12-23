import type { RTMClient } from 'agora-rtm';
import type { ReactNode } from 'react';
import type { AgentSignalSnapshot } from '@/lib/agent-signal';
import type { InspectionSnapshot } from '@/lib/inspection';

export interface AgoraTokenData {
  token: string;
  uid: string;
  channel: string;
  agentId?: string;
  agentUid?: string;
  writtenFeedback?: boolean;
  /** Token for GET /api/coach-speak (lines the coach said through the speak tool) on this channel. */
  speechToken?: string;
  startedAt?: number;
}

export interface ClientStartRequest {
  requester_id: string;
  channel_name: string;
  /** Omitted fields fall back to DEFAULT_SELECTION; invalid values return 400 `{ error }`. */
  practice_language?: import('@/lib/lessons').PracticeLanguage;
  level?: import('@/lib/lessons').LevelId;
  lesson_id?: import('@/lib/lessons').LessonId;
  /** 'practice' (default) or 'scene' (the in-character scene round). Other values return 400 naming `mode`. */
  mode?: import('@/lib/lessons').SessionMode;
  /**
   * Practice only: indices into the selected lesson's vocabulary that the learner
   * said in an EARLIER session (from saved history; see `reviewTermsFor`). Up to
   * six distinct in-range integers; malformed values return 400 naming the field.
   */
  review_terms?: number[];
  /**
   * Optional display name the coach calls the learner (landing page; kept in the
   * browser). Trimmed, whitespace collapsed, control/bidi characters, newlines
   * and `<` `>` `[` `]` backtick stripped, capped at 40 characters, any script. Invalid
   * or empty is treated as absent (no 400). Used in this session's prompt and
   * greeting only; never logged or stored on the server.
   */
  learner_name?: string;
}

export interface RecapRequest {
  practice_language: import('@/lib/lessons').PracticeLanguage;
  transcript: import('@/lib/recap').RecapTurn[];
}

export type RecapResponse = import('@/lib/recap').RecapResult;

export interface StopConversationRequest {
  agent_id: string;
}

export interface AgentResponse {
  agent_id: string;
  agent_uid: string;
  written_feedback: boolean;
  create_ts: number;
  state: string;
  /** Token for GET /api/coach-speak on this channel: the lines this agent said through the speak tool. */
  speech_token?: string;
  /** Experimental coach tool mode only: token for PUT /api/session-progress on this channel. */
  progress_token?: string;
  progress_expires_at?: number;
}

/** Experimental coach tool mode: PUT /api/session-progress with `Authorization: Bearer <progress_token>`. */
export interface SessionProgressRequest {
  channel: string;
  tasks: [boolean, boolean, boolean];
  said: number[];
}

export type { JudgeTasksRequest, JudgeTasksResponse } from '@/lib/task-judge';
export type { ProgressResponse } from '@/lib/progress-sync';

export interface AgoraRenewalTokens {
  rtcToken: string;
  rtmToken: string;
}

export interface ConversationComponentProps {
  agoraData: AgoraTokenData;
  rtmClient: RTMClient;
  onTokenWillExpire: (uid: string) => Promise<AgoraRenewalTokens>;
  onEndConversation: () => void | Promise<void>;
  onBuild: import('react').MouseEventHandler<HTMLButtonElement>;
  ending?: boolean;
  sessionTimeRemaining?: number;
  startupError?: string;
  feedback?: ReactNode;
  onActivityChange?: (snapshot: AgentSignalSnapshot) => void;
  onInspectionChange?: (snapshot: InspectionSnapshot) => void;
}
