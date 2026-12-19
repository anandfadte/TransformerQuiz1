import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  Play,
  RotateCcw,
  TimerOff,
  Trophy,
  XCircle,
} from 'lucide-react';
import { AnswerOptionCard } from '../components/AnswerOptionCard';
import { InteractiveActivities } from '../components/InteractiveActivities';
import { VisualExplanations } from '../components/VisualExplanations';
import { useAppStore } from '../store/useAppStore';
import { apiRequest } from '../utils/api';
import { soundFx } from '../utils/sound';
import { isStaticPagesMode } from '../utils/staticMode';
import { getStaticPracticeQuestions, verifyStaticPracticeAnswer } from '../utils/staticPractice';

interface PracticeQuestion {
  id: number;
  questionCode: string;
  questionType: 'mcq' | 'activity';
  activityType: string | null;
  topic: string;
  difficulty: string;
  questionText: string;
  defaultTimerSeconds: number;
  visualType: string | null;
  activityConfig: Record<string, unknown> | null;
  options: Array<{ optionKey: 'A' | 'B' | 'C' | 'D'; optionText: string }>;
}

interface PracticeAttempt {
  question: PracticeQuestion;
  isCorrect: boolean;
  points: number;
  explanation: string;
}

export function PracticeModePage() {
  const { practiceBestScore, updatePracticeBestScore } = useAppStore();

  const [topics, setTopics] = useState<string[]>([]);
  const [selectedTopic, setSelectedTopic] = useState('ALL');
  const [selectedDifficulty, setSelectedDifficulty] = useState('ALL');
  const [timedMode, setTimedMode] = useState(false);

  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [phase, setPhase] = useState<'setup' | 'active' | 'report'>('setup');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(0);
  const [selectedKey, setSelectedKey] = useState<'A' | 'B' | 'C' | 'D' | null>(null);
  const [verification, setVerification] = useState<{
    isCorrect: boolean;
    correctOptionKey: 'A' | 'B' | 'C' | 'D';
    correctOptionText: string;
    explanation: string;
    visualType: string | null;
  } | null>(null);

  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [attempts, setAttempts] = useState<PracticeAttempt[]>([]);
  const [loading, setLoading] = useState(false);
  const [usingStaticBank, setUsingStaticBank] = useState(isStaticPagesMode());

  useEffect(() => {
    if (isStaticPagesMode()) {
      const staticData = getStaticPracticeQuestions();
      setTopics(staticData.topics);
      setUsingStaticBank(true);
      return;
    }
    apiRequest<{ questions: PracticeQuestion[]; topics: string[] }>('/api/practice/questions')
      .then((res) => setTopics(res.topics))
      .catch(() => {
        const staticData = getStaticPracticeQuestions();
        setTopics(staticData.topics);
        setUsingStaticBank(true);
      });
  }, []);

  const currentQuestion = questions[currentIdx];

  useEffect(() => {
    if (phase !== 'active' || !timedMode || !currentQuestion || verification) return;
    if (remainingSec <= 0) {
      // Auto-mark unanswered when timer expires
      handleVerify({ timeout: true });
      return;
    }
    const id = setTimeout(() => setRemainingSec((s) => s - 1), 1000);
    return () => clearTimeout(id);
  });

  const startPractice = async (customQuestions?: PracticeQuestion[]) => {
    setLoading(true);
    try {
      let list = customQuestions;
      if (!list) {
        if (usingStaticBank || isStaticPagesMode()) {
          list = getStaticPracticeQuestions(selectedTopic, selectedDifficulty).questions;
        } else {
          try {
            const params = new URLSearchParams();
            if (selectedTopic !== 'ALL') params.set('topic', selectedTopic);
            if (selectedDifficulty !== 'ALL') params.set('difficulty', selectedDifficulty);
            const res = await apiRequest<{ questions: PracticeQuestion[] }>(
              `/api/practice/questions?${params.toString()}`
            );
            list = res.questions;
          } catch {
            setUsingStaticBank(true);
            list = getStaticPracticeQuestions(selectedTopic, selectedDifficulty).questions;
          }
        }
      }
      if (!list.length) return;
      setQuestions(list);
      setCurrentIdx(0);
      setScore(0);
      setStreak(0);
      setAttempts([]);
      setSelectedKey(null);
      setVerification(null);
      setRemainingSec(list[0].defaultTimerSeconds);
      setPhase('active');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (opts: {
    optionKey?: 'A' | 'B' | 'C' | 'D';
    activityPayload?: Record<string, unknown>;
    timeout?: boolean;
  }) => {
    if (!currentQuestion || verification) return;

    if (opts.optionKey) setSelectedKey(opts.optionKey);

    let res: {
      isCorrect: boolean;
      correctOptionKey: 'A' | 'B' | 'C' | 'D';
      correctOptionText: string;
      explanation: string;
      visualType: string | null;
    };

    if (usingStaticBank || isStaticPagesMode()) {
      res = verifyStaticPracticeAnswer({
        questionId: currentQuestion.id,
        selectedOptionKey: opts.timeout ? undefined : opts.optionKey,
        activityPayload: opts.timeout ? undefined : opts.activityPayload,
      });
    } else {
      try {
        res = await apiRequest<{
          isCorrect: boolean;
          correctOptionKey: 'A' | 'B' | 'C' | 'D';
          correctOptionText: string;
          explanation: string;
          visualType: string | null;
        }>('/api/practice/verify', {
          method: 'POST',
          body: JSON.stringify({
            questionId: currentQuestion.id,
            selectedOptionKey: opts.timeout ? undefined : opts.optionKey,
            activityPayload: opts.timeout ? undefined : opts.activityPayload,
          }),
        });
      } catch {
        setUsingStaticBank(true);
        res = verifyStaticPracticeAnswer({
          questionId: currentQuestion.id,
          selectedOptionKey: opts.timeout ? undefined : opts.optionKey,
          activityPayload: opts.timeout ? undefined : opts.activityPayload,
        });
      }
    }

    const isCorrect = !opts.timeout && res.isCorrect;
    let earned = 0;
    let nextStreak = 0;
    if (isCorrect) {
      nextStreak = streak + 1;
      const speedBonus = timedMode
        ? Math.round(500 * (remainingSec / currentQuestion.defaultTimerSeconds))
        : 250;
      const streakBonus = nextStreak === 3 ? 100 : nextStreak === 5 ? 250 : 0;
      earned = 500 + speedBonus + streakBonus;
      soundFx.playCorrect();
    } else {
      soundFx.playIncorrect();
    }

    const nextScore = score + earned;
    setScore(nextScore);
    setStreak(nextStreak);
    updatePracticeBestScore(nextScore);
    setVerification({ ...res, isCorrect });
    setAttempts((prev) => [
      ...prev,
      {
        question: currentQuestion,
        isCorrect,
        points: earned,
        explanation: res.explanation,
      },
    ]);
  };

  const handleNext = () => {
    if (currentIdx + 1 >= questions.length) {
      setPhase('report');
      return;
    }
    const nextIdx = currentIdx + 1;
    setCurrentIdx(nextIdx);
    setSelectedKey(null);
    setVerification(null);
    setRemainingSec(questions[nextIdx].defaultTimerSeconds);
  };

  const incorrectQuestions = attempts.filter((a) => !a.isCorrect).map((a) => a.question);
  const correctCount = attempts.filter((a) => a.isCorrect).length;
  const accuracy = attempts.length > 0 ? Math.round((correctCount / attempts.length) * 100) : 0;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      {phase === 'setup' && (
        <div className="glass-card-strong rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-semibold text-indigo-200">
                <BookOpen className="h-3.5 w-3.5" /> Individual Practice Mode
                {usingStaticBank && ' · Static Mode'}
              </div>
              <h1 className="mt-2 font-display text-3xl font-bold text-white">
                Practice at Your Own Pace
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                No game PIN needed. Choose topics, toggle timed or untimed mode, get instant explanations, and retry missed questions.
              </p>
            </div>
            <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-center">
              <div className="text-[11px] uppercase text-amber-300 font-bold">Personal Best</div>
              <div className="font-mono text-xl font-bold text-white">
                {practiceBestScore.toLocaleString()} pts
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="practice-topic" className="text-xs font-semibold uppercase text-slate-300">
                Topic Filter
              </label>
              <select
                id="practice-topic"
                value={selectedTopic}
                onChange={(e) => setSelectedTopic(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white"
              >
                <option value="ALL">All Transformer Topics (30 MCQs + 5 Activities)</option>
                {topics.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="practice-diff" className="text-xs font-semibold uppercase text-slate-300">
                Difficulty Level
              </label>
              <select
                id="practice-diff"
                value={selectedDifficulty}
                onChange={(e) => setSelectedDifficulty(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white"
              >
                <option value="ALL">All Levels</option>
                <option value="Easy">Level 1 — Easy</option>
                <option value="Beginner to Intermediate">Level 2 — Beginner to Intermediate</option>
                <option value="Intermediate">Level 3 — Intermediate</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-700/80 bg-slate-900/60 p-4">
            <div className="flex items-center gap-3">
              {timedMode ? (
                <Clock className="h-5 w-5 text-cyan-400" />
              ) : (
                <TimerOff className="h-5 w-5 text-slate-400" />
              )}
              <div>
                <div className="text-sm font-bold text-white">
                  {timedMode ? 'Timed Practice Enabled' : 'Untimed Self-Paced Mode'}
                </div>
                <div className="text-xs text-slate-400">
                  {timedMode
                    ? 'Countdown timer active with speed bonus scoring.'
                    : 'Take your time reading each concept and visual.'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTimedMode((v) => !v)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                timedMode
                  ? 'bg-cyan-500 text-slate-950'
                  : 'border border-slate-600 bg-slate-800 text-slate-200'
              }`}
            >
              {timedMode ? 'Switch to Untimed' : 'Enable Timer'}
            </button>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => startPractice()}
            className="gradient-btn flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-bold text-white"
          >
            <Play className="h-5 w-5" /> Start Practice Session
          </button>
        </div>
      )}

      {phase === 'active' && currentQuestion && (
        <div className="space-y-4">
          <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
            <div className="text-xs font-semibold text-indigo-200">
              {currentQuestion.questionCode} · Question {currentIdx + 1} / {questions.length} ·{' '}
              {currentQuestion.topic} ({currentQuestion.difficulty})
            </div>
            <div className="flex items-center gap-4 text-xs font-mono">
              <span className="text-amber-300 flex items-center gap-1">
                <Flame className="h-4 w-4" /> Streak {streak}
              </span>
              <span className="font-bold text-cyan-300">{score.toLocaleString()} pts</span>
              {timedMode && (
                <span className={`font-bold ${remainingSec <= 5 ? 'text-rose-400' : 'text-white'}`}>
                  {remainingSec}s
                </span>
              )}
            </div>
          </div>

          <div className="glass-card-strong rounded-3xl p-6 space-y-5">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              {currentQuestion.questionText}
            </h2>

            {currentQuestion.questionType === 'activity' && currentQuestion.activityType ? (
              <InteractiveActivities
                activityType={currentQuestion.activityType}
                activityConfig={currentQuestion.activityConfig}
                revealed={Boolean(verification)}
                disabled={Boolean(verification)}
                allowInteractiveSliders={true}
                onSubmitActivity={(payload) => handleVerify({ activityPayload: payload })}
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {currentQuestion.options.map((opt) => (
                  <AnswerOptionCard
                    key={opt.optionKey}
                    optionKey={opt.optionKey}
                    text={opt.optionText}
                    selected={selectedKey === opt.optionKey}
                    disabled={Boolean(verification)}
                    revealedCorrect={Boolean(
                      verification && verification.correctOptionKey === opt.optionKey
                    )}
                    revealedWrongSelection={Boolean(
                      verification &&
                        !verification.isCorrect &&
                        selectedKey === opt.optionKey
                    )}
                    onClick={() => handleVerify({ optionKey: opt.optionKey })}
                  />
                ))}
              </div>
            )}

            {verification && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4 pt-2"
              >
                <div
                  className={`rounded-2xl border p-4 ${
                    verification.isCorrect
                      ? 'border-emerald-400/50 bg-emerald-500/15'
                      : 'border-rose-400/50 bg-rose-500/15'
                  }`}
                >
                  <div className="flex items-center gap-2 font-display text-lg font-bold text-white">
                    {verification.isCorrect ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <XCircle className="h-5 w-5 text-rose-400" />
                    )}
                    {verification.isCorrect
                      ? 'Correct!'
                      : `Correct Answer: ${verification.correctOptionKey}. ${verification.correctOptionText}`}
                  </div>
                  <p className="mt-2 text-sm text-slate-200 leading-relaxed">
                    {verification.explanation}
                  </p>
                </div>

                <VisualExplanations visualType={verification.visualType} revealed={true} />

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleNext}
                    className="gradient-btn rounded-xl px-6 py-2.5 text-sm font-bold text-white"
                  >
                    {currentIdx + 1 >= questions.length ? 'View Performance Report' : 'Next Question'}
                  </button>
                </div>
              </motion.div>
            )}
          </div>
        </div>
      )}

      {phase === 'report' && (
        <div className="glass-card-strong rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <Trophy className="mx-auto h-12 w-12 text-amber-400" />
            <h1 className="font-display text-3xl font-bold text-white">Practice Report</h1>
            <p className="text-sm text-slate-300">
              Score: <strong className="text-cyan-300">{score.toLocaleString()} pts</strong> · Accuracy:{' '}
              <strong className="text-emerald-300">{accuracy}%</strong> ({correctCount}/{attempts.length})
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 text-center">
            <div className="rounded-2xl border border-slate-700 bg-slate-900/70 p-4">
              <Award className="mx-auto h-6 w-6 text-amber-400 mb-1" />
              <div className="font-mono text-lg font-bold text-white">
                {practiceBestScore.toLocaleString()}
              </div>
              <div className="text-xs text-slate-400">Personal Best</div>
            </div>
            <div className="rounded-2xl border border-slate-700 bg-slate-900/70 p-4">
              <div className="font-mono text-lg font-bold text-emerald-300">{correctCount}</div>
              <div className="text-xs text-slate-400">Correct Answers</div>
            </div>
            <div className="rounded-2xl border border-slate-700 bg-slate-900/70 p-4">
              <div className="font-mono text-lg font-bold text-rose-300">
                {incorrectQuestions.length}
              </div>
              <div className="text-xs text-slate-400">To Review</div>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            {incorrectQuestions.length > 0 && (
              <button
                type="button"
                onClick={() => startPractice(incorrectQuestions)}
                className="gradient-btn flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white"
              >
                <RotateCcw className="h-4 w-4" />
                Retry {incorrectQuestions.length} Incorrect Question(s)
              </button>
            )}
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="rounded-xl border border-slate-700 bg-slate-800 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:border-cyan-400"
            >
              Change Topics / Restart
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
