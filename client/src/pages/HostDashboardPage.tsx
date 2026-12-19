import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { io, Socket } from 'socket.io-client';
import {
  BarChart3,
  CheckSquare,
  Copy,
  Edit3,
  Eye,
  LogOut,
  MonitorPlay,
  Pause,
  Play,
  Plus,
  SkipForward,
  Square,
  StopCircle,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { AnalyticsDashboard } from '../components/AnalyticsDashboard';
import { useAppStore } from '../store/useAppStore';
import {
  DifficultyLevel,
  HostQuestionRecord,
  LeaderboardEntry,
  SessionQuestionView,
  SessionStatus,
} from '../types';
import { apiRequest } from '../utils/api';

type HostTab = 'session' | 'questions' | 'analytics';

interface SessionRow {
  id: string;
  title: string;
  pinCode: string;
  status: SessionStatus;
  participantCount: number;
  questionCount: number;
}

export function HostDashboardPage() {
  const navigate = useNavigate();
  const { hostToken, hostUser, setHostAuth } = useAppStore();

  const [activeTab, setActiveTab] = useState<HostTab>('session');
  const [questions, setQuestions] = useState<HostQuestionRecord[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);

  // Create Session State
  const [sessionTitle, setSessionTitle] = useState('Transformer Architecture Live Quiz');
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<number[]>([]);
  const [randomizeQuestions, setRandomizeQuestions] = useState(false);
  const [randomizeOptions, setRandomizeOptions] = useState(true);
  const [enableSpeedBonus, setEnableSpeedBonus] = useState(true);
  const [enableStreakBonus, setEnableStreakBonus] = useState(true);
  const [enableLeaderboard, setEnableLeaderboard] = useState(true);
  const [enableExplanations, setEnableExplanations] = useState(true);
  const [timerOverride, setTimerOverride] = useState<string>('');
  const [filterDiff, setFilterDiff] = useState<string>('ALL');

  // Active Session Control State
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [activePin, setActivePin] = useState<string>('');
  const [activeJoinUrl, setActiveJoinUrl] = useState<string>('');
  const [activeStatus, setActiveStatus] = useState<SessionStatus>('LOBBY');
  const [participants, setParticipants] = useState<
    Array<{ studentId: string; studentName: string; isConnected: number }>
  >([]);
  const [currentQuestion, setCurrentQuestion] = useState<SessionQuestionView | null>(null);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Question CRUD Form State
  const [editingId, setEditingId] = useState<number | null>(null);
  const [qTopic, setQTopic] = useState('Self-Attention');
  const [qDiff, setQDiff] = useState<DifficultyLevel>('Easy');
  const [qText, setQText] = useState('');
  const [qExplanation, setQExplanation] = useState('');
  const [qTimer, setQTimer] = useState(30);
  const [qOpts, setQOpts] = useState(['', '', '', '']);
  const [qCorrectIdx, setQCorrectIdx] = useState(0);

  const socketRef = useRef<Socket | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [qRes, sRes] = await Promise.all([
        apiRequest<{ questions: HostQuestionRecord[] }>('/api/questions', { auth: true }),
        apiRequest<{ sessions: SessionRow[] }>('/api/sessions', { auth: true }),
      ]);
      setQuestions(qRes.questions);
      setSessions(sRes.sessions);
      setSelectedQuestionIds((prev) =>
        prev.length > 0 ? prev : qRes.questions.slice(0, 10).map((q) => q.id)
      );
      if (!activeSessionId && sRes.sessions.length > 0) {
        const live = sRes.sessions.find((s) => s.status !== 'COMPLETED') || sRes.sessions[0];
        setActiveSessionId(live.id);
      }
    } catch (err) {
      if ((err as Error).message.includes('401') || (err as Error).message.includes('authentication')) {
        setHostAuth(null, null);
        navigate('/host/login');
      }
    }
  }, [activeSessionId, navigate, setHostAuth]);

  useEffect(() => {
    if (!hostToken) {
      navigate('/host/login');
      return;
    }
    loadData();
  }, [hostToken, navigate, loadData]);

  // Connect Socket.IO when activeSessionId changes
  useEffect(() => {
    if (!activeSessionId || !hostToken) return;

    apiRequest<{
      session: {
        title: string;
        pinCode: string;
        joinUrl: string;
        status: SessionStatus;
      };
      participants: typeof participants;
      currentQuestion: SessionQuestionView | null;
      leaderboard: LeaderboardEntry[];
      answerProgress: { answeredCount: number };
    }>(`/api/sessions/${activeSessionId}`, { auth: true })
      .then((res) => {
        setActivePin(res.session.pinCode);
        setActiveJoinUrl(res.session.joinUrl);
        setActiveStatus(res.session.status);
        setParticipants(res.participants);
        setCurrentQuestion(res.currentQuestion);
        setLeaderboard(res.leaderboard);
        setAnsweredCount(res.answerProgress.answeredCount);
      })
      .catch(() => undefined);

    const socket = io('/', { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('host:join_session', { sessionId: activeSessionId, token: hostToken });
    });

    socket.on('quiz:lobby_update', (data: { participants: typeof participants }) => {
      setParticipants(data.participants || []);
    });

    socket.on('quiz:question_started', (data: { question: SessionQuestionView }) => {
      setActiveStatus('QUESTION_ACTIVE');
      setCurrentQuestion(data.question);
      setAnsweredCount(0);
    });

    socket.on('quiz:answer_count', (data: { answeredCount: number }) => {
      setAnsweredCount(data.answeredCount);
    });

    socket.on('quiz:paused', () => setActiveStatus('PAUSED'));
    socket.on('quiz:resumed', () => setActiveStatus('QUESTION_ACTIVE'));
    socket.on('quiz:question_closed', () => setActiveStatus('QUESTION_CLOSED'));
    socket.on('quiz:answer_reveal', () => setActiveStatus('ANSWER_REVEAL'));

    socket.on('quiz:leaderboard', (data: { leaderboard: LeaderboardEntry[] }) => {
      setActiveStatus('LEADERBOARD');
      setLeaderboard(data.leaderboard || []);
    });

    socket.on('quiz:completed', (data: { leaderboard: LeaderboardEntry[] }) => {
      setActiveStatus('COMPLETED');
      setLeaderboard(data.leaderboard || []);
      loadData();
    });

    return () => {
      socket.disconnect();
    };
  }, [activeSessionId, hostToken, loadData]);

  const handleCreateSession = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (selectedQuestionIds.length === 0) {
      setErrorMsg('Please select at least 1 question.');
      return;
    }

    try {
      const created = await apiRequest<{
        sessionId: string;
        pinCode: string;
        joinUrl: string;
      }>('/api/sessions', {
        method: 'POST',
        auth: true,
        body: JSON.stringify({
          title: sessionTitle,
          questionIds: selectedQuestionIds,
          settings: {
            randomizeQuestions,
            randomizeOptions,
            enableSpeedBonus,
            enableStreakBonus,
            enableLeaderboard,
            enableExplanations,
            defaultTimerOverride: timerOverride ? Number(timerOverride) : null,
          },
        }),
      });
      setActiveSessionId(created.sessionId);
      setActivePin(created.pinCode);
      setActiveJoinUrl(created.joinUrl);
      setActiveStatus('LOBBY');
      await loadData();
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  const emitHostAction = (event: string) => {
    if (!socketRef.current || !activeSessionId) return;
    setErrorMsg(null);
    socketRef.current.emit(
      event,
      { sessionId: activeSessionId },
      (res: { ok: boolean; error?: string }) => {
        if (res && !res.ok) setErrorMsg(res.error || 'Action failed');
      }
    );
  };

  const handleSaveQuestion = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const keys: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
    const payload = {
      questionType: 'mcq',
      topic: qTopic,
      difficulty: qDiff,
      questionText: qText,
      explanation: qExplanation,
      defaultTimerSeconds: Number(qTimer),
      options: keys.map((k, idx) => ({
        optionKey: k,
        optionText: qOpts[idx],
        isCorrect: idx === qCorrectIdx,
      })),
    };

    try {
      if (editingId) {
        await apiRequest(`/api/questions/${editingId}`, {
          method: 'PUT',
          auth: true,
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/questions', {
          method: 'POST',
          auth: true,
          body: JSON.stringify(payload),
        });
      }
      setEditingId(null);
      setQText('');
      setQExplanation('');
      setQOpts(['', '', '', '']);
      await loadData();
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  const handleDeleteQuestion = async (id: number) => {
    setErrorMsg(null);
    try {
      await apiRequest(`/api/questions/${id}`, { method: 'DELETE', auth: true });
      await loadData();
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  const filteredQuestions = questions.filter((q) =>
    filterDiff === 'ALL' ? true : q.difficulty === filterDiff
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Professor Control Center</h1>
          <p className="text-sm text-slate-300">
            Signed in as <strong>{hostUser?.displayName || 'Professor'}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('session')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              activeTab === 'session'
                ? 'bg-cyan-500 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            Live Session & Setup
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('questions')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              activeTab === 'questions'
                ? 'bg-cyan-500 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            Question Bank ({questions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              activeTab === 'analytics'
                ? 'bg-cyan-500 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <BarChart3 className="h-4 w-4" /> Analytics & CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setHostAuth(null, null);
              navigate('/host/login');
            }}
            className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300 hover:border-rose-400"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: LIVE SESSION & SETUP */}
      {activeTab === 'session' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Active Session Control Room */}
          <div className="lg:col-span-7 space-y-5">
            {activeSessionId ? (
              <div className="glass-card-strong rounded-3xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold uppercase text-cyan-400">
                      Active Session · Status: {activeStatus}
                    </div>
                    <div className="font-mono text-3xl font-black tracking-[0.2em] text-white mt-0.5">
                      PIN: {activePin}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to={`/host/projector/${activeSessionId}`}
                      target="_blank"
                      className="gradient-btn flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white"
                    >
                      <MonitorPlay className="h-4 w-4" /> Open Projector Mode
                    </Link>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-12 items-center rounded-2xl border border-slate-700/80 bg-slate-900/70 p-4">
                  <div className="sm:col-span-4 flex justify-center">
                    <div className="rounded-xl bg-white p-2.5">
                      {activeJoinUrl && <QRCodeSVG value={activeJoinUrl} size={115} />}
                    </div>
                  </div>
                  <div className="sm:col-span-8 space-y-2">
                    <div className="text-xs font-semibold text-slate-400">
                      Shareable Joining URL (set PUBLIC_APP_URL in .env for LAN/Public QR)
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        readOnly
                        value={activeJoinUrl}
                        className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-cyan-300"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(activeJoinUrl);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 1500);
                        }}
                        className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200"
                      >
                        <Copy className="h-3.5 w-3.5 inline mr-1" />
                        {copied ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <div className="text-xs text-slate-300">
                      Connected Students:{' '}
                      <strong className="text-emerald-300">
                        {participants.filter((p) => p.isConnected === 1).length}
                      </strong>{' '}
                      / {participants.length} total
                    </div>
                  </div>
                </div>

                {/* Live Quiz Controls */}
                <div className="flex flex-wrap gap-2.5">
                  {activeStatus === 'LOBBY' && (
                    <button
                      type="button"
                      onClick={() => emitHostAction('host:start_quiz')}
                      className="gradient-btn flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-bold text-white"
                    >
                      <Play className="h-4 w-4" /> Start Quiz
                    </button>
                  )}
                  {activeStatus === 'QUESTION_ACTIVE' && (
                    <>
                      <button
                        type="button"
                        onClick={() => emitHostAction('host:pause_quiz')}
                        className="rounded-xl border border-amber-400/50 bg-amber-500/20 px-4 py-2.5 text-xs font-bold text-amber-200"
                      >
                        <Pause className="h-4 w-4 inline mr-1" /> Pause
                      </button>
                      <button
                        type="button"
                        onClick={() => emitHostAction('host:close_question')}
                        className="rounded-xl border border-slate-600 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200"
                      >
                        Close Early
                      </button>
                      <button
                        type="button"
                        onClick={() => emitHostAction('host:reveal_answer')}
                        className="gradient-btn flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white"
                      >
                        <Eye className="h-4 w-4" /> Reveal Answer
                      </button>
                    </>
                  )}
                  {activeStatus === 'PAUSED' && (
                    <button
                      type="button"
                      onClick={() => emitHostAction('host:resume_quiz')}
                      className="gradient-btn flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white"
                    >
                      <Play className="h-4 w-4" /> Resume Quiz
                    </button>
                  )}
                  {activeStatus === 'QUESTION_CLOSED' && (
                    <button
                      type="button"
                      onClick={() => emitHostAction('host:reveal_answer')}
                      className="gradient-btn flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-bold text-white"
                    >
                      <Eye className="h-4 w-4" /> Reveal Answer & Explanation
                    </button>
                  )}
                  {activeStatus === 'ANSWER_REVEAL' && (
                    <>
                      <button
                        type="button"
                        onClick={() => emitHostAction('host:show_leaderboard')}
                        className="rounded-xl border border-indigo-400/50 bg-indigo-500/20 px-4 py-2.5 text-xs font-bold text-indigo-100"
                      >
                        <Trophy className="h-4 w-4 inline mr-1" /> Show Leaderboard
                      </button>
                      <button
                        type="button"
                        onClick={() => emitHostAction('host:next_question')}
                        className="gradient-btn flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-bold text-white"
                      >
                        Next Question <SkipForward className="h-4 w-4" />
                      </button>
                    </>
                  )}
                  {activeStatus === 'LEADERBOARD' && (
                    <button
                      type="button"
                      onClick={() => emitHostAction('host:next_question')}
                      className="gradient-btn flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-bold text-white"
                    >
                      Next Question <SkipForward className="h-4 w-4" />
                    </button>
                  )}
                  {activeStatus !== 'COMPLETED' && (
                    <button
                      type="button"
                      onClick={() => emitHostAction('host:terminate_quiz')}
                      className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
                    >
                      <StopCircle className="h-4 w-4 inline mr-1" /> Terminate Quiz
                    </button>
                  )}
                </div>

                {currentQuestion && (
                  <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-4 space-y-1">
                    <div className="flex justify-between text-xs text-indigo-300 font-semibold">
                      <span>
                        Current: {currentQuestion.questionCode} ({currentQuestion.orderIndex + 1}/
                        {currentQuestion.totalQuestions})
                      </span>
                      <span>
                        Answers: {answeredCount} / {participants.length}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-white">
                      {currentQuestion.questionText}
                    </div>
                  </div>
                )}

                {/* Real-Time Participant Roster */}
                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase text-slate-400 flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" /> Connected Students ({participants.length})
                  </div>
                  <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                    {participants.map((p) => (
                      <span
                        key={p.studentId}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                          p.isConnected
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                            : 'border-slate-700 bg-slate-800 text-slate-400'
                        }`}
                      >
                        {p.studentName} {!p.isConnected && '(offline)'}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="glass-card rounded-3xl p-8 text-center text-slate-300">
                No active session selected. Create a new quiz session on the right!
              </div>
            )}

            {/* Existing Sessions Switcher */}
            {sessions.length > 0 && (
              <div className="glass-card rounded-2xl p-4 space-y-2">
                <div className="text-xs font-bold uppercase text-slate-400">Recent Sessions</div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {sessions.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setActiveSessionId(s.id)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2 text-left text-xs transition-colors ${
                        activeSessionId === s.id
                          ? 'border-cyan-400 bg-cyan-500/15 text-white'
                          : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span className="font-semibold">{s.title}</span>
                      <span className="font-mono text-cyan-300">
                        PIN {s.pinCode} · {s.status} · {s.participantCount} students
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Create New Quiz Session Form */}
          <form
            onSubmit={handleCreateSession}
            className="lg:col-span-5 glass-card rounded-3xl p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-white">Create New Quiz Session</h2>

            <div className="space-y-1">
              <label htmlFor="session-title" className="text-xs font-semibold text-slate-300">
                Session Title
              </label>
              <input
                id="session-title"
                type="text"
                value={sessionTitle}
                onChange={(e) => setSessionTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                { label: 'Randomize Questions', val: randomizeQuestions, set: setRandomizeQuestions },
                { label: 'Randomize Options', val: randomizeOptions, set: setRandomizeOptions },
                { label: 'Speed Bonus Scoring', val: enableSpeedBonus, set: setEnableSpeedBonus },
                { label: 'Streak Bonus Scoring', val: enableStreakBonus, set: setEnableStreakBonus },
                { label: 'Show Leaderboard', val: enableLeaderboard, set: setEnableLeaderboard },
                { label: 'Show Explanations', val: enableExplanations, set: setEnableExplanations },
              ].map((toggle) => (
                <label
                  key={toggle.label}
                  className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/60 px-3 py-2 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={toggle.val}
                    onChange={(e) => toggle.set(e.target.checked)}
                    className="accent-cyan-400"
                  />
                  <span className="text-slate-200">{toggle.label}</span>
                </label>
              ))}
            </div>

            <div className="space-y-1">
              <label htmlFor="timer-override" className="text-xs font-semibold text-slate-300">
                Timer Override (seconds, optional)
              </label>
              <input
                id="timer-override"
                type="number"
                min={5}
                max={300}
                value={timerOverride}
                onChange={(e) => setTimerOverride(e.target.value)}
                placeholder="Leave blank to use question defaults (20s / 30s / 45s)"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs text-white"
              />
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-200">
                  Select Questions ({selectedQuestionIds.length} selected)
                </span>
                <div className="flex gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSelectedQuestionIds(questions.map((q) => q.id))}
                    className="rounded bg-slate-800 px-2 py-1 text-cyan-300"
                  >
                    All ({questions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedQuestionIds([])}
                    className="rounded bg-slate-800 px-2 py-1 text-slate-300"
                  >
                    Clear
                  </button>
                  <select
                    value={filterDiff}
                    onChange={(e) => setFilterDiff(e.target.value)}
                    className="rounded bg-slate-800 px-2 py-1 text-slate-200"
                  >
                    <option value="ALL">All Levels</option>
                    <option value="Easy">Easy</option>
                    <option value="Beginner to Intermediate">Beginner-Int</option>
                    <option value="Intermediate">Intermediate</option>
                  </select>
                </div>
              </div>

              <div className="max-h-56 overflow-y-auto space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/60 p-2">
                {filteredQuestions.map((q) => {
                  const checked = selectedQuestionIds.includes(q.id);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() =>
                        setSelectedQuestionIds((prev) =>
                          checked ? prev.filter((id) => id !== q.id) : [...prev, q.id]
                        )
                      }
                      className={`flex w-full items-start gap-2 rounded-lg p-2 text-left text-xs ${
                        checked ? 'bg-cyan-500/15 text-white' : 'text-slate-400 hover:bg-slate-900'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="h-4 w-4 shrink-0 text-cyan-400 mt-0.5" />
                      ) : (
                        <Square className="h-4 w-4 shrink-0 text-slate-600 mt-0.5" />
                      )}
                      <div>
                        <span className="font-mono font-bold text-cyan-300 mr-1.5">
                          {q.questionCode}
                        </span>
                        <span>{q.questionText}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="gradient-btn w-full rounded-2xl py-3 text-sm font-bold text-white"
            >
              Generate PIN & Open Lobby
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: QUESTION BANK CRUD */}
      {activeTab === 'questions' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveQuestion}
            className="lg:col-span-5 glass-card rounded-3xl p-6 space-y-3.5"
          >
            <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <Plus className="h-5 w-5 text-cyan-400" />
              {editingId ? 'Edit Question' : 'Add Custom Question'}
            </h2>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs text-slate-300">Topic</label>
                <input
                  required
                  value={qTopic}
                  onChange={(e) => setQTopic(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-xs text-slate-300">Difficulty</label>
                <select
                  value={qDiff}
                  onChange={(e) => setQDiff(e.target.value as DifficultyLevel)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                >
                  <option value="Easy">Easy</option>
                  <option value="Beginner to Intermediate">Beginner to Intermediate</option>
                  <option value="Intermediate">Intermediate</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-300">Question Text</label>
              <textarea
                required
                rows={2}
                value={qText}
                onChange={(e) => setQText(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="space-y-2">
              <div className="text-xs text-slate-300">Four Options (select radio for correct answer)</div>
              {(['A', 'B', 'C', 'D'] as const).map((k, idx) => (
                <div key={k} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="correctOpt"
                    checked={qCorrectIdx === idx}
                    onChange={() => setQCorrectIdx(idx)}
                    className="accent-emerald-400"
                  />
                  <span className="font-mono text-xs font-bold text-cyan-300">{k}</span>
                  <input
                    required
                    value={qOpts[idx]}
                    onChange={(e) => {
                      const next = [...qOpts];
                      next[idx] = e.target.value;
                      setQOpts(next);
                    }}
                    placeholder={`Option ${k} text`}
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="text-xs text-slate-300">Conceptual Explanation</label>
              <textarea
                required
                rows={2}
                value={qExplanation}
                onChange={(e) => setQExplanation(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
            </div>

            <div>
              <label className="text-xs text-slate-300">Default Timer (seconds)</label>
              <input
                type="number"
                min={5}
                max={300}
                value={qTimer}
                onChange={(e) => setQTimer(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="gradient-btn flex-1 rounded-xl py-2.5 text-xs font-bold text-white"
              >
                {editingId ? 'Save Changes' : 'Add Question'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setQText('');
                    setQExplanation('');
                    setQOpts(['', '', '', '']);
                  }}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
            {questions.map((q) => (
              <div
                key={q.id}
                className="glass-card rounded-2xl p-4 flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="font-mono font-bold text-cyan-300">{q.questionCode}</span>
                    <span className="rounded bg-indigo-500/20 px-2 py-0.5 text-indigo-200">
                      {q.topic}
                    </span>
                    <span className="text-slate-400">
                      {q.difficulty} · {q.defaultTimerSeconds}s
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-white">{q.questionText}</div>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(q.id);
                      setQTopic(q.topic);
                      setQDiff(q.difficulty);
                      setQText(q.questionText);
                      setQExplanation(q.explanation);
                      setQTimer(q.defaultTimerSeconds);
                      setQOpts(q.options.map((o) => o.optionText));
                      setQCorrectIdx(Math.max(0, q.options.findIndex((o) => o.isCorrect)));
                    }}
                    aria-label={`Edit ${q.questionCode}`}
                    className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:border-cyan-400"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteQuestion(q.id)}
                    aria-label={`Delete ${q.questionCode}`}
                    className="rounded-lg border border-slate-700 p-1.5 text-rose-300 hover:border-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: ANALYTICS & CSV EXPORTS */}
      {activeTab === 'analytics' && (
        <AnalyticsDashboard
          sessions={sessions}
          initialSessionId={activeSessionId}
          onSessionDeleted={async (deletedId) => {
            if (activeSessionId === deletedId) setActiveSessionId('');
            await loadData();
          }}
        />
      )}
    </div>
  );
}
