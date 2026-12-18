'use client';

import { useState, useRef, useMemo, Suspense, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { FeedbackDrawer } from './DemoFeedback';
import { QuickstartPreCallCard } from './QuickstartPreCallCard';
import { usePathname, useRouter } from 'next/navigation';
import { ScenarioIdentity } from './ScenarioIdentity';
import { Dialog } from './ui/dialog';
import { LessonBar } from './LessonBar';
import { CardRail } from './CardRail';
import { CoachStage } from './CoachStage';
import { LessonTermsContext, languageToneOf } from './lesson-ui';
import { RecapView, type RecapState } from './RecapView';
import { ScenarioFaq } from './ScenarioFaq';
import { Alert, AlertDescription } from './ui/alert';
import { Button } from './ui/button';
import type { RTMClient } from 'agora-rtm';
import type {
  AgoraTokenData,
  AgentResponse,
  ClientStartRequest,
  RecapRequest,
  RecapResponse,
  AgoraRenewalTokens,
} from '../types/conversation';
import {
  DEFAULT_SELECTION,
  DISPLAY_LANGUAGES,
  getUnits,
  lessonKey,
  getLesson,
  type LessonId,
  type LessonSelection,
  type SessionMode,
} from '@/lib/lessons';
import {
  getLessonGame,
  getSessionGame,
  getShareCard,
  mergeHistory,
  type GameSegment,
  type JudgedEvidence,
  type LocalHistory,
} from '@/lib/game';
import { practiceWeek, reviewTermsFor } from '@/lib/history';
import { localDay } from '@/lib/local-history';
import { normalizeLearnerName, personalizeTerms } from '@/lib/learner-name';
import { isHistoryEmpty, useSavedProgress, useTurnReporting } from './use-saved-progress';
import { ProgressExtras } from './ProgressViews';
import { ShareRecap } from './ShareRecap';
import { useGameFx } from './game-fx';
import { getScenarioPresentation } from '@/lib/presentation';
import type { AgentSignalSnapshot } from '@/lib/agent-signal';
import { EMPTY_INSPECTION, type InspectionSnapshot } from '@/lib/inspection';
import { DeveloperGuide } from './DeveloperGuide';
import { ScenarioInspector } from './ScenarioInspector';
import { ErrorBoundary } from './ErrorBoundary';
import { LoadingSkeleton } from './LoadingSkeleton';
import { LessonSetup } from './LessonSetup';
import { ConversationWorkspace } from './ConversationWorkspace';

// Dynamically import the ConversationComponent with ssr disabled
const ConversationComponent = dynamic(() => import('./ConversationComponent'), {
  ssr: false,
});

// Dynamically import AgoraRTCProvider (browser-only).
// The AgoraVoiceAI toolkit is initialized inside ConversationComponent after
// the RTC join succeeds, so this wrapper only needs to provide the RTC client.
const AgoraProvider = dynamic(
  async () => {
    const { AgoraRTCProvider, default: AgoraRTC } =
      await import('agora-rtc-react');
    return {
      default: function AgoraProviders({
        children,
      }: {
        children: React.ReactNode;
      }) {
        // useRef persists across StrictMode's simulated unmount/remount, so only
        // one RTC client is ever created per session (useMemo creates two in StrictMode).
        const clientRef = useRef<ReturnType<
          typeof AgoraRTC.createClient
        > | null>(null);
        if (!clientRef.current) {
          clientRef.current = AgoraRTC.createClient({
            mode: 'rtc',
            codec: 'vp8',
          });
        }
        return (
          <AgoraRTCProvider client={clientRef.current}>
            {children}
          </AgoraRTCProvider>
        );
      },
    };
  },
  { ssr: false },
);

const SESSION_LIMIT_MS = 10 * 60 * 1000;
// Gives the RTC leave from the unmounted session time to finish before the same
// uid joins again for the next lesson.
const SWITCH_SETTLE_MS = 400;

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown };
    return typeof body.error === 'string' && body.error ? body.error : fallback;
  } catch {
    return fallback;
  }
}

async function inviteAgent(
  requester: string,
  channel: string,
  { language, level, lessonId }: LessonSelection,
  mode: SessionMode,
  reviewTerms: number[] = [],
  learnerName: string | null = null,
): Promise<AgentResponse> {
  const body: ClientStartRequest = {
    requester_id: requester,
    channel_name: channel,
    practice_language: language,
    level,
    lesson_id: lessonId,
    mode,
    ...(mode === 'practice' && reviewTerms.length ? { review_terms: reviewTerms } : {}),
    ...(learnerName ? { learner_name: learnerName } : {}),
  };
  const response = await fetch('/api/invite-agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(await readError(response, 'The coach could not be started.'));
  }
  return (await response.json()) as AgentResponse;
}

async function requestRecap(
  language: LessonSelection['language'],
  transcript: RecapRequest['transcript'],
): Promise<RecapState> {
  try {
    const request: RecapRequest = { practice_language: language, transcript };
    const response = await fetch('/api/recap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    if (!response.ok) return { status: 'unavailable' };
    const result = (await response.json()) as RecapResponse;
    if (!result.available) return { status: 'unavailable' };
    return {
      status: 'ready',
      strength: result.strength,
      improvements: result.improvements.slice(0, 2),
    };
  } catch {
    return { status: 'unavailable' };
  }
}

export default function LandingPage() {
  const router = useRouter();
  const pathname = usePathname();
  const previousPath = useRef<string | null>(null);
  const leavingFor = useRef<string | null>(null);
  const [routeNotice, setRouteNotice] = useState('');
  const scenario = getScenarioPresentation();
  const [selection, setSelection] = useState<LessonSelection>(DEFAULT_SELECTION);
  // Completed transcript segments from earlier lessons in this session.
  const [archive, setArchive] = useState<GameSegment[]>([]);
  const [finishedSegments, setFinishedSegments] = useState<GameSegment[]>([]);
  // Practice (coached) or scene (in-character round) for the coach now running.
  const [sessionMode, setSessionMode] = useState<SessionMode>('practice');
  const sessionModeRef = useRef<SessionMode>('practice');
  const [switching, setSwitching] = useState(false);
  const [switchTarget, setSwitchTarget] = useState<{ lessonId: LessonId; mode: SessionMode } | null>(null);
  // Lesson bar element that hosts the session countdown and connection status.
  const [metaSlot, setMetaSlot] = useState<HTMLElement | null>(null);
  // True while the old session is unmounted and the next coach is being invited.
  const [holdSession, setHoldSession] = useState(false);
  // Bumped per coach so ConversationComponent remounts cleanly.
  const [sessionKey, setSessionKey] = useState(0);
  const [switchError, setSwitchError] = useState<{
    message: string;
    target: { lessonId: LessonId; mode: SessionMode };
  } | null>(null);
  const [recap, setRecap] = useState<RecapState>({ status: 'idle' });
  // Saved progress: the setup view, the snapshot taken at session start, the merged result.
  const saved = useSavedProgress();
  const commitHistory = saved.commit;
  // The learner's display name (optional, browser-saved). Captured at session
  // start so lesson switches, the scene round and the recap use the same name.
  const typedName = normalizeLearnerName(saved.learnerName);
  const [sessionName, setSessionName] = useState<string | null>(null);
  const sessionNameRef = useRef<string | null>(null);
  const [sessionHistory, setSessionHistory] = useState<LocalHistory | null>(null);
  const sessionHistoryRef = useRef<LocalHistory | null>(null);
  const [finalHistory, setFinalHistory] = useState<LocalHistory | null>(null);
  const [newBadges, setNewBadges] = useState<string[]>([]);
  const [judged, setJudged] = useState<JudgedEvidence[]>([]);
  const judgedRef = useRef<JudgedEvidence[]>([]);
  const [progressToken, setProgressToken] = useState<string | null>(null);
  const [reviewCue, setReviewCue] = useState(false);
  const switchInFlight = useRef(false);
  const recapRun = useRef(0);
  const [showConversation, setShowConversation] = useState(false);
  const [activity, setActivity] = useState<AgentSignalSnapshot>({
    state: 'idle',
    micEnabled: false,
  });
  const [inspection, setInspection] =
    useState<InspectionSnapshot>(EMPTY_INSPECTION);
  const [feedbackPlacement, setFeedbackPlacement] = useState<'pre_call' | 'header' | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [buildOpen, setBuildOpen] = useState(false);
  const buildTrigger = useRef<HTMLButtonElement>(null);

  const openBuild: React.MouseEventHandler<HTMLButtonElement> = (event) => {
    buildTrigger.current = event.currentTarget;
    setBuildOpen(true);
  };

  const restoreBuildFocus = (event: Event) => {
    if (buildTrigger.current?.isConnected) {
      event.preventDefault();
      buildTrigger.current.focus();
    }
  };
  const [outcome, setOutcome] = useState('');

  // Preload heavy modules on mount so they're already cached when the user
  // clicks the start button — eliminates the ~1.8s dynamic-import delay.
  useEffect(() => {
    import('./ConversationComponent').catch(() => {});
    import('agora-rtc-react').catch(() => {});
    import('agora-rtm').catch(() => {});
  }, []);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agoraData, setAgoraData] = useState<AgoraTokenData | null>(null);
  const [rtmClient, setRtmClient] = useState<RTMClient | null>(null);
  const [agentJoinError, setAgentJoinError] = useState(false);
  const [ending, setEnding] = useState(false);
  const [ended, setEnded] = useState(false);
  const [endedByTimeout, setEndedByTimeout] = useState(false);
  const [sessionTimeRemaining, setSessionTimeRemaining] = useState(SESSION_LIMIT_MS / 1000);
  const [agentJoinMessage, setAgentJoinMessage] = useState('');
  const stopInFlight = useRef(false);

  // Closing an embedded preview can bypass the normal End button.
  useEffect(() => {
    const agentId = agoraData?.agentId;
    if (!agentId) return;
    const leave = () => {
      if (stopInFlight.current) return;
      const body = JSON.stringify({ agent_id: agentId });
      if (!navigator.sendBeacon?.('/api/stop-conversation', body)) {
        void fetch('/api/stop-conversation', { method: 'POST', body, keepalive: true }).catch(() => {});
      }
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener('pagehide', leave);
    window.addEventListener('pageshow', restore);
    return () => {
      window.removeEventListener('pagehide', leave);
      window.removeEventListener('pageshow', restore);
    };
  }, [agoraData?.agentId]);
  const inspectionRef = useRef(inspection);
  const archiveRef = useRef(archive);
  const selectionRef = useRef(selection);
  useEffect(() => {
    inspectionRef.current = inspection;
    archiveRef.current = archive;
    selectionRef.current = selection;
  }, [inspection, archive, selection]);

  const segments = useMemo<GameSegment[]>(
    () => [...archive, { selection, messages: inspection.messages, mode: sessionMode }],
    [archive, selection, inspection.messages, sessionMode],
  );
  // One source of truth for cards, stars and events: the game engine over all segments.
  const lessonGame = useMemo(
    () => getLessonGame(segments, selection, sessionHistory, judged, sessionName),
    [segments, selection, sessionHistory, judged, sessionName],
  );
  const sceneGame = useMemo(
    () => (sessionMode === 'scene' ? getLessonGame(segments.slice(-1), selection, sessionHistory, undefined, sessionName) : null),
    [segments, selection, sessionHistory, sessionMode, sessionName],
  );
  const sessionGame = useMemo(
    () => (ended ? getSessionGame(finishedSegments, sessionHistory, judged, sessionName) : null),
    [ended, finishedSegments, sessionHistory, judged, sessionName],
  );
  const addJudged = useCallback((items: JudgedEvidence[]) => {
    setJudged((previous) => {
      const next = [...previous];
      for (const item of items) {
        if (!next.some((entry) => entry.task === item.task && entry.turnId === item.turnId && entry.lessonKey === item.lessonKey)) next.push(item);
      }
      judgedRef.current = next;
      return next;
    });
  }, []);
  const turnReporting = useTurnReporting({
    active: showConversation && !ended && !holdSession,
    segments,
    selection,
    game: lessonGame,
    channel: agoraData?.channel ?? null,
    progressToken,
    onJudged: addJudged,
  });
  const streamingMessage = useMemo(
    () => [...inspection.messages].reverse().find((message) => message.streaming) ?? null,
    [inspection.messages],
  );
  // Fire each game event's visual once (card pop, toasts, round-end, medal).
  const { fx, reset: resetFx } = useGameFx(showConversation && !ended ? lessonGame?.events : undefined);

  // Clears everything that belongs to the previous session (recap, archive, game).
  const resetSessionState = () => {
    setInspection({
      ...EMPTY_INSPECTION,
      lifecycle: 'starting',
      startedAt: Date.now(),
    });
    setOutcome('');
    setEnded(false);
    setEndedByTimeout(false);
    setArchive([]);
    setFinishedSegments([]);
    setSessionMode('practice');
    sessionModeRef.current = 'practice';
    resetFx();
    setSwitchError(null);
    setHoldSession(false);
    setRecap({ status: 'idle' });
    recapRun.current += 1;
    setJudged([]);
    judgedRef.current = [];
    setNewBadges([]);
    setFinalHistory(null);
    turnReporting.reset();
  };

  /**
   * Starts a fresh practice session. `target` starts a specific lesson (recap
   * restart). From the recap, the previous session's recap stays on screen until
   * the new session is connected, so a failed start keeps it and shows a retry.
   */
  const handleStartConversation = async (target?: LessonSelection) => {
    if (isLoading || showConversation) return;
    const fromRecap = ended;
    const startSelection = target ?? selection;
    const startName = typedName;
    setIsLoading(true);
    setActivity({ state: 'connecting', micEnabled: false });
    if (fromRecap) {
      setInspection((previous) => ({ ...previous, lifecycle: 'starting' }));
    } else {
      resetSessionState();
    }
    setSessionTimeRemaining(SESSION_LIMIT_MS / 1000);
    setError(null);
    setAgentJoinError(false);
    setAgentJoinMessage('');
    setSessionKey((key) => key + 1);

    try {
      // 0. Saved progress snapshot for this session (bounded; never blocks the start).
      const history = await saved.snapshotForSession().catch(() => null);
      const reviewTerms = history ? reviewTermsFor(history, startSelection) : [];

      // 1. Fetch RTC token + channel
      // console.log('Fetching Agora token...');
      const agoraResponse = await fetch('/api/generate-agora-token');
      const responseData = await agoraResponse.json();
      // console.log('Agora token response: uid =', responseData.uid, 'channel =', responseData.channel);

      if (!agoraResponse.ok) {
        throw new Error(
          `Failed to generate Agora token: ${JSON.stringify(responseData)}`,
        );
      }

      // 2. Run agent invite and RTM setup in parallel — both only need the token response.
      //    RTM must be ready before ConversationComponent mounts so AgoraVoiceAI
      //    can subscribe immediately. Agent invite is non-fatal.
      const [agentData, rtm] = await Promise.all([
        // 2a. Start the coach for the chosen lesson
        inviteAgent(responseData.uid, responseData.channel, startSelection, 'practice', reviewTerms, startName)
          .then((agent) => {
            if (!agent.agent_uid) {
              setAgentJoinError(true);
              setAgentJoinMessage('The coach could not join this session.');
            }
            return agent;
          })
          .catch((err) => {
            console.error('Failed to start conversation with agent:', err);
            setAgentJoinError(true);
            setAgentJoinMessage(err instanceof Error ? err.message : '');
            return null;
          }),

        // 2b. Set up RTM (dynamically imported to keep it client-only)
        (async () => {
          const { default: AgoraRTM } = await import('agora-rtm');
          const rtm: RTMClient = new AgoraRTM.RTM(
            process.env.NEXT_PUBLIC_AGORA_APP_ID!,
            responseData.uid,
          );
          await rtm.login({ token: responseData.token });
          await rtm.subscribe(responseData.channel);
          // console.log('RTM ready, channel:', responseData.channel);
          return rtm;
        })(),
      ]);

      // 3. All dependencies ready — store state and show conversation
      if (fromRecap) resetSessionState();
      setSelection(startSelection);
      setSessionName(startName);
      sessionNameRef.current = startName;
      setSessionHistory(history);
      sessionHistoryRef.current = history;
      setProgressToken(agentData?.progress_token ?? null);
      setReviewCue(!!agentData && reviewTerms.length > 0);
      setRtmClient(rtm);
      setAgoraData({
        ...responseData,
        agentId: agentData?.agent_id,
        agentUid: agentData?.agent_uid,
        writtenFeedback: agentData?.written_feedback,
        speechToken: agentData?.speech_token,
        startedAt: Date.now(),
      });
      setShowConversation(true);
      setRouteNotice('');
      router.push('/practice');
    } catch (err) {
      setActivity({ state: 'error', micEnabled: false });
      setInspection((previous) => ({
        ...previous,
        lifecycle: 'error',
        agentState: 'error',
        events: [
          {
            id: 'startup-error',
            time: Date.now(),
            kind: 'error',
            label: 'Could not start voice conversation',
            detail: 'Check the server configuration and try again.',
          },
        ],
      }));
      setError(
        'Could not connect to the Speaking Coach. Please try again.',
      );
      console.error('Error starting conversation:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleTokenWillExpire = useCallback(
    async (uid: string): Promise<AgoraRenewalTokens> => {
      try {
        const channel = agoraData?.channel;
        if (!channel) {
          throw new Error('Missing channel for token renewal');
        }

        // RTC and RTM tokens are renewed independently:
        //   - RTC uses the browser client's assigned UID (passed in from ConversationComponent).
        //   - RTM uses the same UID that was used during RTM login (agoraData.uid).
        // Both are fetched in parallel to stay within the token-expiry grace-period window.
        const [rtcResponse, rtmResponse] = await Promise.all([
          fetch(`/api/generate-agora-token?channel=${channel}&uid=${uid}`),
          fetch(
            `/api/generate-agora-token?channel=${channel}&uid=${agoraData.uid}`,
          ),
        ]);
        const [rtcData, rtmData] = await Promise.all([
          rtcResponse.json(),
          rtmResponse.json(),
        ]);

        if (!rtcResponse.ok || !rtmResponse.ok) {
          throw new Error('Failed to generate renewal tokens');
        }

        return {
          rtcToken: rtcData.token,
          rtmToken: rtmData.token,
        };
      } catch (error) {
        console.error('Error renewing token:', error);
        throw error;
      }
    },
    [agoraData],
  );

  // Restarts the coach for another lesson (or the scene round of this one) on the
  // same channel, RTM login and ten-minute deadline. The old agent must stop
  // successfully first so the lesson shown on screen is always the one the coach is
  // teaching. Changing lesson always returns to practice mode.
  const changeLesson = useCallback(
    async ({ lessonId, mode: nextMode }: { lessonId: LessonId; mode: SessionMode }) => {
      if (!agoraData || switchInFlight.current || stopInFlight.current || ending) return;
      if (lessonId === selection.lessonId && nextMode === sessionMode && !agentJoinError) return;
      switchInFlight.current = true;
      setSwitching(true);
      setSwitchTarget({ lessonId, mode: nextMode });
      setSwitchError(null);
      const current = selection;
      const currentMode = sessionMode;
      const next: LessonSelection = { ...selection, lessonId };
      const snapshot = inspectionRef.current.messages.filter(
        (message) => !message.streaming && message.text.trim() && message.text !== '…',
      );
      try {
        if (agoraData.agentId) {
          try {
            const response = await fetch('/api/stop-conversation', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ agent_id: agoraData.agentId }),
            });
            const result = await response.json();
            if (!response.ok || result.success !== true) throw new Error('Agent stop failed');
          } catch (err) {
            console.error('Could not stop the coach for a lesson change:', err);
            setSwitchError({
              message: `Could not switch. The coach is still on “${getLesson(current).title}”.`,
              target: { lessonId, mode: nextMode },
            });
            return;
          }
        }
        // Old agent is stopped: archive its transcript, then tear the session down so
        // RTC and the toolkit leave before the same uid rejoins.
        setArchive((previous) => [...previous, { selection: current, messages: snapshot, mode: currentMode }]);
        setInspection((previous) => ({ ...previous, messages: [] }));
        setAgoraData((previous) => (previous ? { ...previous, agentId: undefined, speechToken: undefined } : previous));
        setAgentJoinError(false);
        setActivity({ state: 'connecting', micEnabled: false });
        setHoldSession(true);
        try {
          const [agent] = await Promise.all([
            inviteAgent(
              agoraData.uid,
              agoraData.channel,
              next,
              nextMode,
              sessionHistoryRef.current ? reviewTermsFor(sessionHistoryRef.current, next) : [],
              sessionNameRef.current,
            ),
            new Promise((resolve) => setTimeout(resolve, SWITCH_SETTLE_MS)),
          ]);
          setAgoraData((previous) => (previous ? { ...previous, agentId: agent.agent_id, agentUid: agent.agent_uid, writtenFeedback: agent.written_feedback, speechToken: agent.speech_token } : previous));
          setProgressToken(agent.progress_token ?? null);
          setReviewCue(
            nextMode === 'practice' &&
              !!sessionHistoryRef.current &&
              reviewTermsFor(sessionHistoryRef.current, next).length > 0,
          );
          setSelection(next);
          setSessionMode(nextMode);
          sessionModeRef.current = nextMode;
        } catch (err) {
          console.error('Could not start the coach for the new lesson:', err);
          setAgentJoinError(true);
          setAgentJoinMessage(err instanceof Error ? err.message : '');
          setSwitchError({
            message: `Could not start the coach for “${getLesson(next).title}”${nextMode === 'scene' ? ' (scene)' : ''}.`,
            target: { lessonId, mode: nextMode },
          });
        }
        setSessionKey((key) => key + 1);
        setHoldSession(false);
      } finally {
        switchInFlight.current = false;
        setSwitching(false);
        setSwitchTarget(null);
      }
    },
    [agoraData, agentJoinError, selection, sessionMode, ending],
  );

  const handleEndConversation = useCallback(async () => {
    // A lesson switch owns the agent until it finishes; the deadline timer retries.
    if (stopInFlight.current || switchInFlight.current) return;
    stopInFlight.current = true;
    setEnding(true);
    setError(null);
    try {
      if (agoraData?.agentId) {
        const response = await fetch('/api/stop-conversation', {
          method: 'POST',
          keepalive: true,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ agent_id: agoraData.agentId }),
        });
        const result = await response.json();
        if (!response.ok || result.success !== true)
          throw new Error('Agent stop failed');
      }
      await rtmClient
        ?.logout()
        .catch((err) => console.error('RTM logout error:', err));
      setRtmClient(null);
      setAgoraData(null);
      setShowConversation(false);
      setSwitchError(null);
      setActivity({ state: 'ended', micEnabled: false });
      setInspection((previous) => ({
        ...previous,
        lifecycle: 'ended',
        agentState: 'ended',
        microphoneState: null,
        transport: 'DISCONNECTED',
        endedAt: Date.now(),
        events: [
          ...previous.events,
          {
            id: `session-ended-${Date.now()}`,
            time: Date.now(),
            kind: 'transport' as const,
            label: 'Session ended',
          },
        ].slice(-100),
      }));
      setEndedByTimeout(
        agoraData?.startedAt != null &&
          Date.now() >= agoraData.startedAt + SESSION_LIMIT_MS,
      );
      setEnded(true);
      if (leavingFor.current) {
        leavingFor.current = null;
      } else {
        router.push('/recap');
      }

      // Written feedback: one request for the whole session, only with learner turns.
      const finished = [
        ...archiveRef.current,
        {
          selection: selectionRef.current,
          messages: inspectionRef.current.messages,
          mode: sessionModeRef.current,
        },
      ];
      setFinishedSegments(finished);
      // Saved progress: fold this session into history (derived facts only, never transcripts).
      const before = sessionHistoryRef.current;
      const merged = mergeHistory(before, getSessionGame(finished, before, judgedRef.current, sessionNameRef.current), Date.now(), localDay());
      commitHistory(merged);
      setFinalHistory(merged);
      setNewBadges(Object.keys(merged.badges).filter((id) => !(before && id in before.badges)));
      const turns = finished.flatMap(({ messages }) =>
        messages
          .filter((message) => !message.streaming && message.text.trim() && message.text !== '…')
          .map((message) => ({ role: message.role, text: message.text.trim() })),
      );
      if (!turns.some((turn) => turn.role === 'user')) {
        setRecap({ status: 'insufficient' });
      } else if (!agoraData?.writtenFeedback) {
        setRecap({ status: 'local' });
      } else {
        const run = ++recapRun.current;
        setRecap({ status: 'loading' });
        void requestRecap(selectionRef.current.language, turns).then((result) => {
          if (recapRun.current === run) setRecap(result);
        });
      }
    } catch (err) {
      console.error('Error ending voice session:', err);
      leavingFor.current = null;
      router.replace('/practice');
      setError(
        'Could not end the conversation. Your session is still open. Try ending it again.',
      );
    } finally {
      stopInFlight.current = false;
      setEnding(false);
    }
  }, [agoraData, rtmClient, commitHistory, router]);

  // The shared route layout retains session ownership and recap state. History
  // navigation out of practice uses the same guarded stop as the X button.
  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    if (showConversation && pathname !== '/practice') {
      if (switchInFlight.current || stopInFlight.current) {
        router.replace('/practice');
        return;
      }
      leavingFor.current = pathname;
      void handleEndConversation();
    } else if (!showConversation && (pathname === '/practice' || (pathname === '/recap' && !ended))) {
      setRouteNotice(pathname === '/recap' ? 'Your recap is available after a practice session in this tab.' : 'Choose a lesson and start practice to connect the coach.');
      router.replace('/');
    }
  }, [pathname, showConversation, ended, handleEndConversation, router]);

  useEffect(() => {
    if (!showConversation || agoraData?.startedAt == null) return;

    const deadline = agoraData.startedAt + SESSION_LIMIT_MS;
    let nextAttemptAt = deadline;
    const checkDeadline = () => {
      const now = Date.now();
      setSessionTimeRemaining(Math.max(0, Math.ceil((deadline - now) / 1000)));
      if (now < nextAttemptAt || stopInFlight.current) return;
      // Retry failed stops without flooding the endpoint. Wall time also
      // catches overdue sessions when a background tab becomes active again.
      nextAttemptAt = now + 5000;
      void handleEndConversation();
    };
    const timer = window.setInterval(checkDeadline, 1000);
    document.addEventListener('visibilitychange', checkDeadline);
    window.addEventListener('focus', checkDeadline);
    checkDeadline();
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', checkDeadline);
      window.removeEventListener('focus', checkDeadline);
    };
  }, [showConversation, agoraData, handleEndConversation]);

  const endedMessages = useMemo(
    () =>
      finishedSegments.flatMap(({ messages }, index) =>
        messages.map((message) => ({ ...message, id: `${index}-${message.id}` })),
      ),
    [finishedSegments],
  );
  const recapSelection = finishedSegments.at(-1)?.selection ?? selection;
  const mode = showConversation ? 'session' : ended && pathname === '/recap' ? 'ended' : 'ready';
  const today = useMemo(() => localDay(), []);
  const shareCard = useMemo(() => (sessionGame ? getShareCard(sessionGame, today) : null), [sessionGame, today]);
  const switchAlert = switchError ? (
    <Alert variant="destructive">
      <AlertDescription>
        {switchError.message}
        <Button
          variant="outline"
          size="sm"
          className="mt-2"
          disabled={switching || ending}
          onClick={() => void changeLesson(switchError.target)}
        >
          Try again
        </Button>
      </AlertDescription>
    </Alert>
  ) : null;

  const lessonTerms = useMemo(
    () => ({ language: selection.language, terms: personalizeTerms(getLesson(selection).vocabulary, sessionName) }),
    [selection, sessionName],
  );
  const switchingTo =
    switching && switchTarget
      ? `${getLesson({ ...selection, lessonId: switchTarget.lessonId }).title}${switchTarget.mode === 'scene' ? ' — the scene' : ''}`
      : null;

  return (
    <div className="app-shell" data-mode={mode} data-tone={languageToneOf(DISPLAY_LANGUAGES.findIndex((pack) => pack.id === selection.language))}>
      <div className="stage-backdrop" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <Dialog>
        <ScenarioIdentity scenario={scenario} onInspect={() => setInspectorOpen(true)} onFeedback={() => setFeedbackPlacement('header')} />
        <ScenarioFaq />
      </Dialog>
      <Dialog open={feedbackPlacement !== null} onOpenChange={(open) => { if (!open) setFeedbackPlacement(null); }}>
        {feedbackPlacement && <FeedbackDrawer placement={feedbackPlacement} hadSession={ended || showConversation} />}
      </Dialog>
      {routeNotice && mode === 'ready' ? <p className="route-notice" role="status">{routeNotice}</p> : null}
      <LessonTermsContext.Provider value={lessonTerms}>
      <ConversationWorkspace
        mode={mode}
        label={scenario.name}
        metaSlot={metaSlot}
        bar={
          mode === 'session' ? (
            <LessonBar
              selection={selection}
              onSwitch={(lessonId) => void changeLesson({ lessonId, mode: 'practice' })}
              mode={sessionMode}
              onBackToPractice={() => void changeLesson({ lessonId: selection.lessonId, mode: 'practice' })}
              switching={switching}
              disabled={ending}
              onMetaSlot={setMetaSlot}
              reviewCue={reviewCue}
            />
          ) : undefined
        }
        stage={
          mode === 'session' ? (
            <CoachStage
              activity={
                agentJoinError
                  ? { state: 'error', micEnabled: activity.micEnabled }
                  : activity
              }
              switchingTo={switchingTo}
              stopped={agentJoinError}
              tasks={(sceneGame ?? lessonGame)?.tasks ?? []}
              fx={fx}
              mode={sessionMode}
              sceneMedal={lessonGame?.sceneMedal}
              onPlayScene={() => void changeLesson({ lessonId: selection.lessonId, mode: 'scene' })}
            />
          ) : undefined
        }
        rail={
          mode === 'session' ? (
            lessonGame ? <CardRail game={lessonGame} streaming={streamingMessage} fx={fx} /> : null
          ) : undefined
        }
      >
        {mode === 'ended' ? (
          <RecapView
            name={scenario.name}
            learnerName={sessionName}
            recap={recap}
            session={sessionGame ?? { lessons: [], highlights: [] }}
            language={recapSelection.language}
            endedByTimeout={endedByTimeout}
            messages={endedMessages}
            lastSelection={recapSelection}
            starting={isLoading}
            startError={error}
            onStart={(target) => void handleStartConversation(target)}
            onChangeSetup={() => {
              router.push('/');
              setError(null);
            }}
            week={finalHistory ? practiceWeek(finalHistory, today) : null}
            newBadges={newBadges}
            actions={
              <>
                {shareCard && <ShareRecap card={shareCard} appName={scenario.name} />}
                <Button variant="outline" size="sm" onClick={openBuild}>Build Now</Button>
              </>
            }
          />
        ) : !showConversation ? (
          <LessonSetup
            scenario={scenario}
            isLoading={isLoading}
            error={error}
            selection={selection}
            onSelectionChange={setSelection}
            onStart={() => void handleStartConversation()}
            startActions={
              <QuickstartPreCallCard onBuild={openBuild} onRequestUseCase={() => setFeedbackPlacement('pre_call')} />
            }
            extras={
              isHistoryEmpty(saved.history) ? undefined : (
                <ProgressExtras
                  history={saved.history}
                  today={today}
                  serverEnabled={saved.serverEnabled}
                  onClear={saved.clear}
                />
              )
            }
            completedLessonIds={getUnits(selection.level)
              .flatMap((unit) => unit.lessons.map((lesson) => lesson.id))
              .filter((lessonId) => saved.history.lessons[lessonKey({ ...selection, lessonId })]?.bestStars === 3)}
            learnerName={saved.learnerName}
            onLearnerNameChange={saved.setLearnerName}
          />
        ) : holdSession ? (
          <div className="panel chat-panel chat-switching" role="status">
            <p>Switching lesson. The conversation for the new lesson starts fresh; earlier turns are kept for your recap.</p>
          </div>
        ) : agoraData && rtmClient ? (
          <Suspense fallback={<LoadingSkeleton />}>
            <ErrorBoundary
              fallback={
                <div className="panel chat-panel demo-workspace-fallback" role="alert">
                  <p>Could not load the voice session.</p>
                  <Button
                    variant="outline"
                    disabled={ending}
                    onClick={handleEndConversation}
                  >
                    End conversation
                  </Button>
                </div>
              }
            >
              <AgoraProvider>
                <ConversationComponent
                  key={sessionKey}
                  agoraData={agoraData}
                  rtmClient={rtmClient}
                  onTokenWillExpire={handleTokenWillExpire}
                  onEndConversation={handleEndConversation}
                  onBuild={openBuild}
                  onActivityChange={setActivity}
                  onInspectionChange={setInspection}
                  ending={ending}
                  sessionTimeRemaining={sessionTimeRemaining}
                  startupError={
                    agentJoinError
                      ? `Could not start the coach. ${agentJoinMessage || 'End this session and try again.'}`
                      : undefined
                  }
                  feedback={
                    <>
                      {switchAlert}
                      {agentJoinError && !switchError && (
                        <Alert variant="destructive">
                          <AlertDescription>
                            Could not connect to the Speaking Coach.
                            {agentJoinMessage ? ` ${agentJoinMessage}` : ''} End
                            this session and try again.
                          </AlertDescription>
                        </Alert>
                      )}
                      {error && (
                        <Alert variant="destructive">
                          <AlertDescription>
                            {error}
                            <Button
                              variant="outline"
                              size="sm"
                              className="mt-2"
                              disabled={ending}
                              onClick={handleEndConversation}
                            >
                              Retry ending session
                            </Button>
                          </AlertDescription>
                        </Alert>
                      )}
                    </>
                  }
                />
              </AgoraProvider>
            </ErrorBoundary>
          </Suspense>
        ) : (
          <p className="panel chat-panel demo-workspace-fallback" role="alert">
            Could not load the voice session.
          </p>
        )}
      </ConversationWorkspace>
      </LessonTermsContext.Provider>
      {mode === 'ready' ? (
        <footer className="app-footer">
          <span>Built with</span>
          <ul aria-label="Technology stack">
            {scenario.builtWith.map((technology) => (
              <li key={technology}>{technology}</li>
            ))}
          </ul>
        </footer>
      ) : null}
      <ScenarioInspector
        scenario={scenario}
        language={selection.language}
        snapshot={inspection}
        outcome={outcome}
        onOutcomeChange={setOutcome}
        open={inspectorOpen}
        onOpenChange={setInspectorOpen}
      />
      <DeveloperGuide
        scenario={scenario}
        open={buildOpen}
        onOpenChange={setBuildOpen}
        onCloseAutoFocus={restoreBuildFocus}
      />
    </div>
  );
}
