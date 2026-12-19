import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { io, Socket } from 'socket.io-client';
import {
  Award,
  CheckCircle2,
  Clock,
  Flame,
  Loader2,
  PauseCircle,
  Trophy,
  Users,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { AnswerOptionCard } from '../components/AnswerOptionCard';
import { InteractiveActivities } from '../components/InteractiveActivities';
import { VisualExplanations } from '../components/VisualExplanations';
import { useAppStore } from '../store/useAppStore';
import {
  BadgeAward,
  LeaderboardEntry,
  RevealPayload,
  SessionQuestionView,
  SessionStatus,
} from '../types';
import { soundFx } from '../utils/sound';

export function StudentPlayPage() {
  const navigate = useNavigate();
  const { studentSession, setStudentSession, reducedMotion } = useAppStore();

  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [status, setStatus] = useState<SessionStatus>('LOBBY');
  const [sessionTitle, setSessionTitle] = useState('Transformer Quest');
  const [lobbyParticipants, setLobbyParticipants] = useState<
    Array<{ studentId: string; studentName: string; isConnected: number }>
  >([]);
  const [question, setQuestion] = useState<SessionQuestionView | null>(null);
  const [endsAtMs, setEndsAtMs] = useState<number>(0);
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [selectedKey, setSelectedKey] = useState<'A' | 'B' | 'C' | 'D' | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submittingError, setSubmittingError] = useState<string | null>(null);
  const [reveal, setReveal] = useState<RevealPayload | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [badges, setBadges] = useState<BadgeAward[]>([]);
  const [myStats, setMyStats] = useState<LeaderboardEntry | null>(null);
  const [revisionTopics, setRevisionTopics] = useState<string[]>([]);

  useEffect(() => {
    if (!studentSession) {
      navigate('/join');
      return;
    }

    const socket = io('/', { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    const joinRoom = () => {
      socket.emit(
        'student:join_session',
        {
          sessionId: studentSession.sessionId,
          studentId: studentSession.studentId,
          reconnectToken: studentSession.reconnectToken,
        },
        (res: { ok: boolean; error?: string; state?: Record<string, unknown> }) => {
          if (!res.ok || !res.state) {
            setSubmittingError(res.error || 'Could not reconnect to session.');
            return;
          }
          setConnected(true);
          const st = res.state as {
            title: string;
            status: SessionStatus;
            currentQuestion: SessionQuestionView | null;
            alreadyAnsweredCurrent: boolean;
            remainingMs: number;
            me: LeaderboardEntry | null;
            badges: BadgeAward[];
            leaderboard: LeaderboardEntry[];
            revealInfo: RevealPayload | null;
            recommendedRevisionTopics: string[];
          };
          setSessionTitle(st.title);
          setStatus(st.status);
          setQuestion(st.currentQuestion);
          setSubmitted(st.alreadyAnsweredCurrent);
          if (st.remainingMs > 0) {
            setEndsAtMs(Date.now() + st.remainingMs);
            setRemainingSec(Math.ceil(st.remainingMs / 1000));
          }
          if (st.me) setMyStats(st.me);
          if (st.badges) setBadges(st.badges);
          if (st.leaderboard) setLeaderboard(st.leaderboard);
          if (st.revealInfo) setReveal(st.revealInfo);
          if (st.recommendedRevisionTopics) setRevisionTopics(st.recommendedRevisionTopics);
        }
      );
    };

    socket.on('connect', joinRoom);
    socket.on('disconnect', () => setConnected(false));

    socket.on('quiz:lobby_update', (data: { participants: typeof lobbyParticipants }) => {
      setLobbyParticipants(data.participants || []);
    });

    socket.on(
      'quiz:question_started',
      (data: {
        status: SessionStatus;
        question: SessionQuestionView;
        serverNowMs: number;
        endsAtMs: number;
      }) => {
        setStatus('QUESTION_ACTIVE');
        setQuestion(data.question);
        setSelectedKey(null);
        setSubmitted(false);
        setSubmittingError(null);
        setReveal(null);
        const offset = data.serverNowMs - Date.now();
        setEndsAtMs(data.endsAtMs - offset);
        setRemainingSec(data.question.timerSeconds);
      }
    );

    socket.on('quiz:paused', (data: { remainingMs: number }) => {
      setStatus('PAUSED');
      setRemainingSec(Math.ceil(data.remainingMs / 1000));
    });

    socket.on(
      'quiz:resumed',
      (data: { serverNowMs: number; endsAtMs: number; remainingMs: number }) => {
        setStatus('QUESTION_ACTIVE');
        const offset = data.serverNowMs - Date.now();
        setEndsAtMs(data.endsAtMs - offset);
        setRemainingSec(Math.ceil(data.remainingMs / 1000));
      }
    );

    socket.on('quiz:question_closed', () => {
      setStatus('QUESTION_CLOSED');
      setRemainingSec(0);
    });

    socket.on('quiz:answer_reveal', (data: RevealPayload) => {
      setStatus('ANSWER_REVEAL');
      setReveal(data);
      if (data.studentFeedback?.isCorrect) {
        soundFx.playCorrect();
      } else {
        soundFx.playIncorrect();
      }
    });

    socket.on('quiz:leaderboard', (data: { leaderboard: LeaderboardEntry[] }) => {
      setStatus('LEADERBOARD');
      setLeaderboard(data.leaderboard || []);
      const mine = data.leaderboard?.find((l) => l.studentId === studentSession.studentId);
      if (mine) setMyStats(mine);
    });

    socket.on(
      'quiz:completed',
      (data: {
        leaderboard: LeaderboardEntry[];
        badgesByStudent: Record<string, BadgeAward[]>;
      }) => {
        setStatus('COMPLETED');
        setLeaderboard(data.leaderboard || []);
        const mine = data.leaderboard?.find((l) => l.studentId === studentSession.studentId);
        if (mine) setMyStats(mine);
        setBadges(data.badgesByStudent?.[studentSession.studentId] || []);
        soundFx.playPodium();
        if (!reducedMotion) {
          confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
        }
      }
    );

    return () => {
      socket.disconnect();
    };
  }, [studentSession, navigate, reducedMotion]);

  // Countdown tick
  useEffect(() => {
    if (status !== 'QUESTION_ACTIVE' || !endsAtMs) return;
    const id = setInterval(() => {
      const rem = Math.max(0, Math.ceil((endsAtMs - Date.now()) / 1000));
      setRemainingSec(rem);
    }, 200);
    return () => clearInterval(id);
  }, [status, endsAtMs]);

  const handleSubmitOption = (key: 'A' | 'B' | 'C' | 'D') => {
    if (!socketRef.current || !studentSession || submitted || status !== 'QUESTION_ACTIVE') return;
    setSelectedKey(key);
    setSubmittingError(null);

    socketRef.current.emit(
      'student:submit_answer',
      {
        sessionId: studentSession.sessionId,
        studentId: studentSession.studentId,
        selectedOptionKey: key,
      },
      (res: { ok: boolean; error?: string }) => {
        if (!res.ok) {
          setSubmittingError(res.error || 'Submission failed');
        } else {
          setSubmitted(true);
        }
      }
    );
  };

  const handleSubmitActivity = (payload: Record<string, unknown>) => {
    if (!socketRef.current || !studentSession || submitted || status !== 'QUESTION_ACTIVE') return;
    setSubmittingError(null);

    socketRef.current.emit(
      'student:submit_answer',
      {
        sessionId: studentSession.sessionId,
        studentId: studentSession.studentId,
        activityPayload: payload,
      },
      (res: { ok: boolean; error?: string }) => {
        if (!res.ok) {
          setSubmittingError(res.error || 'Submission failed');
        } else {
          setSubmitted(true);
        }
      }
    );
  };

  if (!studentSession) return null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 space-y-5">
      {/* Status Header */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div>
          <div className="text-xs text-slate-400">{sessionTitle}</div>
          <div className="font-display text-base font-bold text-white flex items-center gap-2">
            {studentSession.studentName}
            <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-xs text-cyan-300">
              PIN {studentSession.pinCode}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {myStats && (
            <div className="text-right">
              <div className="font-mono text-sm font-bold text-cyan-300">
                {myStats.totalScore.toLocaleString()} pts
              </div>
              <div className="text-[11px] text-slate-400">
                Rank #{myStats.rank || '-'} · Streak {myStats.currentStreak}
              </div>
            </div>
          )}
          <div
            className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
              connected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
            }`}
          >
            {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {connected ? 'Live' : 'Reconnecting'}
          </div>
        </div>
      </div>

      {/* LOBBY VIEW */}
      {(status === 'CREATED' || status === 'LOBBY') && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card-strong rounded-3xl p-6 sm:p-8 text-center space-y-6"
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-500/20 text-cyan-300">
            <Users className="h-8 w-8" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-white">You're in the Lobby!</h1>
            <p className="mt-1 text-sm text-slate-300">
              Look at the classroom projector. Your professor will start the quiz shortly.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {lobbyParticipants.map((p) => (
              <span
                key={p.studentId}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                  p.studentId === studentSession.studentId
                    ? 'border-cyan-400 bg-cyan-500/25 text-white'
                    : 'border-slate-700 bg-slate-800/80 text-slate-300'
                }`}
              >
                {p.studentName}
              </span>
            ))}
          </div>
        </motion.div>
      )}

      {/* QUESTION ACTIVE / PAUSED / CLOSED */}
      {(status === 'QUESTION_ACTIVE' || status === 'PAUSED' || status === 'QUESTION_CLOSED') &&
        question && (
          <div className="space-y-4">
            <div className="glass-card rounded-2xl p-4 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="rounded-full bg-indigo-500/20 px-3 py-1 font-semibold text-indigo-200">
                  Question {question.orderIndex + 1} of {question.totalQuestions} · {question.topic}
                </span>
                <span
                  className={`flex items-center gap-1.5 font-mono text-sm font-bold ${
                    remainingSec <= 5 ? 'text-rose-400' : 'text-cyan-300'
                  }`}
                >
                  <Clock className="h-4 w-4" />
                  {remainingSec}s
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 to-purple-500 transition-all duration-200"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(0, (remainingSec / question.timerSeconds) * 100)
                    )}%`,
                  }}
                />
              </div>

              <h2 className="font-display text-xl sm:text-2xl font-bold text-white leading-snug">
                {question.questionText}
              </h2>

              {status === 'PAUSED' && (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 py-3 text-sm font-semibold text-amber-200">
                  <PauseCircle className="h-5 w-5" /> Quiz paused by professor
                </div>
              )}

              {submittingError && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 p-3 text-xs text-rose-200">
                  {submittingError}
                </div>
              )}

              {submitted && (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/15 py-3 text-sm font-semibold text-cyan-200">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Answer locked in! Waiting for reveal...
                </div>
              )}

              {status === 'QUESTION_CLOSED' && !submitted && (
                <div className="rounded-xl border border-slate-600 bg-slate-800/80 py-3 text-center text-sm text-slate-300">
                  Time's up! Waiting for professor to reveal the answer...
                </div>
              )}
            </div>

            {question.questionType === 'activity' && question.activityType ? (
              <InteractiveActivities
                activityType={question.activityType}
                activityConfig={question.activityConfig}
                revealed={false}
                disabled={submitted || status !== 'QUESTION_ACTIVE'}
                onSubmitActivity={handleSubmitActivity}
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {question.options.map((opt) => (
                  <AnswerOptionCard
                    key={opt.displayKey}
                    optionKey={opt.displayKey}
                    text={opt.text}
                    selected={selectedKey === opt.displayKey}
                    disabled={submitted || status !== 'QUESTION_ACTIVE'}
                    onClick={() => handleSubmitOption(opt.displayKey)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

      {/* ANSWER REVEAL */}
      {status === 'ANSWER_REVEAL' && reveal && (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass-card-strong rounded-3xl p-6 space-y-5"
        >
          {reveal.studentFeedback && (
            <div
              className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-4 ${
                reveal.studentFeedback.isCorrect
                  ? 'border-emerald-400/50 bg-emerald-500/15'
                  : 'border-rose-400/50 bg-rose-500/15'
              }`}
            >
              <div className="flex items-center gap-3">
                {reveal.studentFeedback.isCorrect ? (
                  <CheckCircle2 className="h-9 w-9 text-emerald-400" />
                ) : (
                  <XCircle className="h-9 w-9 text-rose-400" />
                )}
                <div>
                  <div className="font-display text-xl font-bold text-white">
                    {reveal.studentFeedback.isCorrect
                      ? 'Correct Answer!'
                      : reveal.studentFeedback.responseStatus === 'UNANSWERED'
                      ? 'Time Expired'
                      : 'Not Quite!'}
                  </div>
                  <div className="text-xs text-slate-200">
                    +{reveal.studentFeedback.totalPointsEarned} pts earned
                    {reveal.studentFeedback.streakBonus ? ` (includes +${reveal.studentFeedback.streakBonus} streak bonus!)` : ''}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs">
                <div className="text-center">
                  <div className="font-mono text-base font-bold text-cyan-300">
                    {reveal.studentFeedback.totalScore}
                  </div>
                  <div className="text-slate-400">Total Score</div>
                </div>
                <div className="text-center">
                  <div className="flex items-center justify-center gap-1 font-mono text-base font-bold text-amber-300">
                    <Flame className="h-4 w-4" />
                    {reveal.studentFeedback.currentStreak}
                  </div>
                  <div className="text-slate-400">Streak</div>
                </div>
                <div className="text-center">
                  <div className="font-mono text-base font-bold text-white">
                    #{reveal.studentFeedback.rank || '-'}
                  </div>
                  <div className="text-slate-400">Rank</div>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-cyan-500/30 bg-slate-900/75 p-4 space-y-2">
            <div className="text-xs font-bold uppercase text-emerald-300">
              Correct Answer: {reveal.correctDisplayKey}. {reveal.correctOptionText}
            </div>
            {reveal.explanation && (
              <p className="text-sm text-slate-200 leading-relaxed">{reveal.explanation}</p>
            )}
          </div>

          <VisualExplanations visualType={reveal.visualType} revealed={true} />
        </motion.div>
      )}

      {/* LEADERBOARD VIEW */}
      {status === 'LEADERBOARD' && (
        <div className="glass-card-strong rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
              <Trophy className="h-6 w-6 text-amber-400" /> Live Standings
            </h2>
            <span className="text-xs text-slate-400">Waiting for next question...</span>
          </div>
          <div className="space-y-2">
            {leaderboard.slice(0, 10).map((entry) => (
              <div
                key={entry.studentId}
                className={`flex items-center justify-between rounded-xl border px-4 py-2.5 ${
                  entry.studentId === studentSession.studentId
                    ? 'border-cyan-400 bg-cyan-500/20'
                    : 'border-slate-700/80 bg-slate-900/70'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-bold text-cyan-300 w-7">
                    #{entry.rank}
                  </span>
                  <span className="font-semibold text-white">{entry.studentName}</span>
                </div>
                <div className="font-mono text-sm font-bold text-white">
                  {entry.totalScore.toLocaleString()} pts
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* COMPLETED FINAL REPORT */}
      {status === 'COMPLETED' && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card-strong rounded-3xl p-6 sm:p-8 space-y-6"
        >
          <div className="text-center space-y-2">
            <Trophy className="mx-auto h-12 w-12 text-amber-400" />
            <h1 className="font-display text-3xl font-bold text-white">Quiz Complete!</h1>
            <p className="text-sm text-slate-300">
              Final Rank: <strong className="text-cyan-300">#{myStats?.rank || '-'}</strong> · Total Score:{' '}
              <strong className="text-white">{myStats?.totalScore.toLocaleString() || 0} pts</strong> · Accuracy:{' '}
              <strong className="text-emerald-300">{myStats?.accuracyPercentage || 0}%</strong>
            </p>
          </div>

          {badges.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Award className="h-4 w-4" /> Achievement Badges Earned
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {badges.map((b) => (
                  <div
                    key={b.badgeCode}
                    className="rounded-xl border border-amber-400/40 bg-amber-500/15 p-3"
                  >
                    <div className="font-display text-sm font-bold text-amber-200">{b.badgeName}</div>
                    <div className="text-xs text-slate-300 mt-0.5">{b.badgeDescription}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-indigo-500/35 bg-indigo-500/10 p-4 space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-indigo-300">
              Recommended Revision Topics
            </div>
            {revisionTopics.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {revisionTopics.map((topic) => (
                  <span
                    key={topic}
                    className="rounded-lg border border-indigo-400/40 bg-indigo-500/20 px-3 py-1 text-xs font-semibold text-indigo-100"
                  >
                    {topic}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-emerald-200">
                Strong mastery across all topics! Explore the AI Playground to deepen your intuition.
              </p>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/playground"
              className="gradient-btn rounded-xl px-5 py-2.5 text-sm font-bold text-white"
            >
              Explore AI Playground
            </Link>
            <button
              type="button"
              onClick={() => {
                setStudentSession(null);
                navigate('/join');
              }}
              className="rounded-xl border border-slate-700 bg-slate-800 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:border-cyan-400"
            >
              Join Another Game
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
}
