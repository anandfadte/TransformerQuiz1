import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { QRCodeSVG } from 'qrcode.react';
import { io, Socket } from 'socket.io-client';
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  SkipForward,
  Trophy,
  Users,
} from 'lucide-react';
import { Bar, BarChart, Cell, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { AnswerOptionCard } from '../components/AnswerOptionCard';
import { VisualExplanations } from '../components/VisualExplanations';
import { useAppStore } from '../store/useAppStore';
import {
  LeaderboardEntry,
  RevealPayload,
  SessionQuestionView,
  SessionStatus,
} from '../types';
import { apiRequest } from '../utils/api';
import { soundFx } from '../utils/sound';

export function ProjectorModePage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const { hostToken, reducedMotion } = useAppStore();

  const socketRef = useRef<Socket | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [title, setTitle] = useState('Transformer Quest');
  const [pinCode, setPinCode] = useState('');
  const [joinUrl, setJoinUrl] = useState('');
  const [status, setStatus] = useState<SessionStatus>('LOBBY');
  const [participants, setParticipants] = useState<
    Array<{ studentId: string; studentName: string; isConnected: number }>
  >([]);
  const [question, setQuestion] = useState<SessionQuestionView | null>(null);
  const [remainingSec, setRemainingSec] = useState(0);
  const [endsAtMs, setEndsAtMs] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [reveal, setReveal] = useState<RevealPayload | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  useEffect(() => {
    if (!hostToken || !sessionId) {
      navigate('/host/login');
      return;
    }

    apiRequest<{
      session: {
        title: string;
        pinCode: string;
        joinUrl: string;
        status: SessionStatus;
        remainingMs: number;
      };
      participants: typeof participants;
      currentQuestion: SessionQuestionView | null;
      leaderboard: LeaderboardEntry[];
      answerProgress: { answeredCount: number };
    }>(`/api/sessions/${sessionId}`, { auth: true })
      .then((res) => {
        setTitle(res.session.title);
        setPinCode(res.session.pinCode);
        setJoinUrl(res.session.joinUrl);
        setStatus(res.session.status);
        setParticipants(res.participants);
        setQuestion(res.currentQuestion);
        setLeaderboard(res.leaderboard);
        setAnsweredCount(res.answerProgress.answeredCount);
        if (res.session.remainingMs > 0) {
          setEndsAtMs(Date.now() + res.session.remainingMs);
          setRemainingSec(Math.ceil(res.session.remainingMs / 1000));
        }
      })
      .catch(() => navigate('/host'));

    const socket = io('/', { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('host:join_session', { sessionId, token: hostToken });
    });

    socket.on('quiz:lobby_update', (data: { participants: typeof participants }) => {
      setParticipants(data.participants || []);
      soundFx.playJoin();
    });

    socket.on(
      'quiz:question_started',
      (data: {
        question: SessionQuestionView;
        serverNowMs: number;
        endsAtMs: number;
      }) => {
        setStatus('QUESTION_ACTIVE');
        setQuestion(data.question);
        setReveal(null);
        setAnsweredCount(0);
        const offset = data.serverNowMs - Date.now();
        setEndsAtMs(data.endsAtMs - offset);
        setRemainingSec(data.question.timerSeconds);
      }
    );

    socket.on('quiz:answer_count', (data: { answeredCount: number }) => {
      setAnsweredCount(data.answeredCount);
    });

    socket.on('quiz:paused', (data: { remainingMs: number }) => {
      setStatus('PAUSED');
      setRemainingSec(Math.ceil(data.remainingMs / 1000));
    });

    socket.on('quiz:resumed', (data: { serverNowMs: number; endsAtMs: number; remainingMs: number }) => {
      setStatus('QUESTION_ACTIVE');
      const offset = data.serverNowMs - Date.now();
      setEndsAtMs(data.endsAtMs - offset);
      setRemainingSec(Math.ceil(data.remainingMs / 1000));
    });

    socket.on('quiz:question_closed', () => {
      setStatus('QUESTION_CLOSED');
      setRemainingSec(0);
    });

    socket.on('quiz:answer_reveal', (data: RevealPayload) => {
      setStatus('ANSWER_REVEAL');
      setReveal(data);
    });

    socket.on('quiz:leaderboard', (data: { leaderboard: LeaderboardEntry[] }) => {
      setStatus('LEADERBOARD');
      setLeaderboard(data.leaderboard || []);
    });

    socket.on('quiz:completed', (data: { leaderboard: LeaderboardEntry[] }) => {
      setStatus('COMPLETED');
      setLeaderboard(data.leaderboard || []);
      soundFx.playPodium();
      if (!reducedMotion) {
        confetti({ particleCount: 150, spread: 90, origin: { y: 0.55 } });
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [sessionId, hostToken, navigate, reducedMotion]);

  useEffect(() => {
    if (status !== 'QUESTION_ACTIVE' || !endsAtMs) return;
    const id = setInterval(() => {
      setRemainingSec(Math.max(0, Math.ceil((endsAtMs - Date.now()) / 1000)));
    }, 200);
    return () => clearInterval(id);
  }, [status, endsAtMs]);

  const emitHost = (event: string) => {
    if (!socketRef.current || !sessionId) return;
    socketRef.current.emit(event, { sessionId });
  };

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => undefined);
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen().catch(() => undefined);
      setIsFullscreen(false);
    }
  };

  const distChartData = reveal
    ? [
        { name: 'A', count: reveal.distribution.A, color: '#f43f5e' },
        { name: 'B', count: reveal.distribution.B, color: '#3b82f6' },
        { name: 'C', count: reveal.distribution.C, color: '#f59e0b' },
        { name: 'D', count: reveal.distribution.D, color: '#10b981' },
      ]
    : [];

  const podium = leaderboard.slice(0, 3);

  return (
    <div className="min-h-screen bg-[#070818] px-6 py-5 flex flex-col justify-between">
      {/* Top Projector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-cyan-400">
            Transformer Quest · Classroom Projector
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">{title}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2 font-mono text-lg font-bold text-white">
            PIN: <span className="text-cyan-300 tracking-widest">{pinCode}</span>
          </div>

          <div className="flex items-center gap-2">
            {status === 'LOBBY' && (
              <button
                type="button"
                onClick={() => emitHost('host:start_quiz')}
                className="gradient-btn flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white"
              >
                <Play className="h-4 w-4" /> Start Quiz
              </button>
            )}
            {status === 'QUESTION_ACTIVE' && (
              <>
                <button
                  type="button"
                  onClick={() => emitHost('host:pause_quiz')}
                  className="rounded-xl border border-amber-400/50 bg-amber-500/20 px-3.5 py-2 text-sm font-bold text-amber-200"
                >
                  <Pause className="h-4 w-4 inline mr-1" /> Pause
                </button>
                <button
                  type="button"
                  onClick={() => emitHost('host:reveal_answer')}
                  className="gradient-btn rounded-xl px-4 py-2 text-sm font-bold text-white"
                >
                  Reveal Answer
                </button>
              </>
            )}
            {status === 'PAUSED' && (
              <button
                type="button"
                onClick={() => emitHost('host:resume_quiz')}
                className="gradient-btn rounded-xl px-4 py-2 text-sm font-bold text-white"
              >
                Resume
              </button>
            )}
            {status === 'QUESTION_CLOSED' && (
              <button
                type="button"
                onClick={() => emitHost('host:reveal_answer')}
                className="gradient-btn rounded-xl px-4 py-2 text-sm font-bold text-white"
              >
                Reveal Answer
              </button>
            )}
            {status === 'ANSWER_REVEAL' && (
              <>
                <button
                  type="button"
                  onClick={() => emitHost('host:show_leaderboard')}
                  className="rounded-xl border border-indigo-400/50 bg-indigo-500/20 px-4 py-2 text-sm font-bold text-indigo-100"
                >
                  Show Leaderboard
                </button>
                <button
                  type="button"
                  onClick={() => emitHost('host:next_question')}
                  className="gradient-btn flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold text-white"
                >
                  Next Question <SkipForward className="h-4 w-4" />
                </button>
              </>
            )}
            {status === 'LEADERBOARD' && (
              <button
                type="button"
                onClick={() => emitHost('host:next_question')}
                className="gradient-btn flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold text-white"
              >
                Next Question <SkipForward className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={toggleFullscreen}
              className="rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-slate-300 hover:border-cyan-400"
              aria-label="Toggle Fullscreen"
            >
              {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Main Projector Stage */}
      <div className="my-auto py-6">
        {(status === 'CREATED' || status === 'LOBBY') && (
          <div className="mx-auto max-w-6xl grid gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-5 glass-card-strong rounded-3xl p-8 text-center space-y-5">
              <div className="text-sm font-semibold uppercase tracking-wider text-cyan-300">
                Scan QR Code or Enter PIN
              </div>
              <div className="mx-auto inline-block rounded-2xl bg-white p-4 shadow-xl">
                {joinUrl && <QRCodeSVG value={joinUrl} size={220} />}
              </div>
              <div className="font-mono text-5xl font-black tracking-[0.22em] text-white">
                {pinCode}
              </div>
              <div className="text-xs text-slate-400 break-all">{joinUrl}</div>
            </div>

            <div className="lg:col-span-7 glass-card rounded-3xl p-8 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-3xl font-bold text-white flex items-center gap-3">
                  <Users className="h-8 w-8 text-cyan-400" />
                  Players Joined ({participants.length})
                </h2>
              </div>
              <div className="flex flex-wrap gap-3 max-h-[360px] overflow-y-auto">
                {participants.map((p) => (
                  <motion.div
                    key={p.studentId}
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="rounded-2xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2.5 text-lg font-bold text-white"
                  >
                    {p.studentName}
                  </motion.div>
                ))}
                {participants.length === 0 && (
                  <div className="text-slate-400 text-lg">Waiting for students to join...</div>
                )}
              </div>
            </div>
          </div>
        )}

        {(status === 'QUESTION_ACTIVE' || status === 'PAUSED' || status === 'QUESTION_CLOSED') &&
          question && (
            <div className="mx-auto max-w-6xl space-y-8">
              <div className="flex items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-cyan-400 bg-slate-900 font-mono text-3xl font-black text-cyan-300">
                    {remainingSec}
                  </div>
                  <div>
                    <div className="text-sm font-bold uppercase tracking-wider text-indigo-300">
                      Question {question.orderIndex + 1} of {question.totalQuestions} · {question.topic}
                    </div>
                    <div className="text-xs text-slate-400">{question.difficulty}</div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-700 bg-slate-900/90 px-6 py-3 text-center">
                  <div className="font-mono text-3xl font-black text-white">{answeredCount}</div>
                  <div className="text-xs uppercase tracking-wider text-slate-400">
                    Answers Received
                  </div>
                </div>
              </div>

              <div className="glass-card-strong rounded-3xl p-8">
                <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight">
                  {question.questionText}
                </h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {question.options.map((opt) => (
                  <AnswerOptionCard
                    key={opt.displayKey}
                    optionKey={opt.displayKey}
                    text={opt.text}
                    large={true}
                    disabled={true}
                  />
                ))}
              </div>
            </div>
          )}

        {status === 'ANSWER_REVEAL' && reveal && question && (
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="grid gap-6 lg:grid-cols-12 items-start">
              <div className="lg:col-span-7 glass-card-strong rounded-3xl p-7 space-y-4">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Correct Answer · Classroom Accuracy: {reveal.classroomAccuracy}%
                </div>
                <div className="rounded-2xl border border-emerald-400/50 bg-emerald-500/20 p-5 font-display text-2xl sm:text-3xl font-bold text-white">
                  {reveal.correctDisplayKey}. {reveal.correctOptionText}
                </div>
                {reveal.explanation && (
                  <p className="text-lg text-slate-200 leading-relaxed">{reveal.explanation}</p>
                )}
                <VisualExplanations visualType={reveal.visualType} revealed={true} />
              </div>

              <div className="lg:col-span-5 glass-card rounded-3xl p-6 space-y-3">
                <div className="text-sm font-bold text-white">Answer Distribution</div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={distChartData}>
                      <XAxis dataKey="name" stroke="#94a3b8" />
                      <YAxis allowDecimals={false} stroke="#94a3b8" />
                      <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                        {distChartData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {status === 'LEADERBOARD' && (
          <div className="mx-auto max-w-4xl glass-card-strong rounded-3xl p-8 space-y-5">
            <h2 className="font-display text-4xl font-bold text-white flex items-center gap-3">
              <Trophy className="h-9 w-9 text-amber-400" /> Top Classroom Standings
            </h2>
            <div className="space-y-3">
              {leaderboard.slice(0, 8).map((entry) => (
                <motion.div
                  layout
                  key={entry.studentId}
                  className="flex items-center justify-between rounded-2xl border border-slate-700/80 bg-slate-900/85 px-5 py-3.5"
                >
                  <div className="flex items-center gap-4">
                    <span className="font-mono text-2xl font-black text-cyan-300 w-10">
                      #{entry.rank}
                    </span>
                    <span className="text-xl font-bold text-white">{entry.studentName}</span>
                    {entry.rankMovement > 0 && (
                      <span className="inline-flex items-center text-xs font-bold text-emerald-400">
                        <ArrowUp className="h-3.5 w-3.5" /> +{entry.rankMovement}
                      </span>
                    )}
                    {entry.rankMovement < 0 && (
                      <span className="inline-flex items-center text-xs font-bold text-rose-400">
                        <ArrowDown className="h-3.5 w-3.5" /> {entry.rankMovement}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-6">
                    <span className="text-sm text-slate-400">
                      {entry.accuracyPercentage}% acc
                    </span>
                    <span className="font-mono text-2xl font-black text-white">
                      {entry.totalScore.toLocaleString()}
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {status === 'COMPLETED' && (
          <div className="mx-auto max-w-5xl text-center space-y-8">
            <div>
              <div className="text-sm font-bold uppercase tracking-widest text-amber-300">
                Final Classroom Winners
              </div>
              <h2 className="mt-1 font-display text-5xl font-black text-white">
                Transformer Quest Podium
              </h2>
            </div>

            <div className="grid gap-6 sm:grid-cols-3 items-end pt-6">
              {/* 2nd Place */}
              {podium[1] && (
                <motion.div
                  initial={{ y: 30, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.2 }}
                  className="glass-card rounded-3xl p-6 border-slate-400/50 bg-slate-800/70 sm:order-1"
                >
                  <div className="font-mono text-3xl font-black text-slate-300">#2</div>
                  <div className="mt-2 font-display text-2xl font-bold text-white">
                    {podium[1].studentName}
                  </div>
                  <div className="mt-1 font-mono text-xl text-cyan-300">
                    {podium[1].totalScore.toLocaleString()} pts
                  </div>
                </motion.div>
              )}

              {/* 1st Place */}
              {podium[0] && (
                <motion.div
                  initial={{ y: 40, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  className="glass-card-strong rounded-3xl p-8 border-2 border-amber-400 bg-gradient-to-b from-amber-500/20 to-slate-900/90 sm:order-2 sm:-translate-y-4 shadow-2xl shadow-amber-500/20"
                >
                  <Trophy className="mx-auto h-12 w-12 text-amber-400 mb-2" />
                  <div className="font-mono text-4xl font-black text-amber-300">#1</div>
                  <div className="mt-2 font-display text-3xl font-extrabold text-white">
                    {podium[0].studentName}
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-amber-200">
                    {podium[0].totalScore.toLocaleString()} pts
                  </div>
                </motion.div>
              )}

              {/* 3rd Place */}
              {podium[2] && (
                <motion.div
                  initial={{ y: 30, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.35 }}
                  className="glass-card rounded-3xl p-6 border-amber-700/50 bg-amber-950/30 sm:order-3"
                >
                  <div className="font-mono text-3xl font-black text-amber-500">#3</div>
                  <div className="mt-2 font-display text-2xl font-bold text-white">
                    {podium[2].studentName}
                  </div>
                  <div className="mt-1 font-mono text-xl text-cyan-300">
                    {podium[2].totalScore.toLocaleString()} pts
                  </div>
                </motion.div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="text-center text-xs text-slate-500">
        Transformer Quest · Learn. Compete. Master Transformers.
      </div>
    </div>
  );
}
