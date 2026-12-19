import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Download, FileSpreadsheet, Filter, Trash2 } from 'lucide-react';
import { apiRequest, downloadProtectedCsv } from '../utils/api';

interface SessionSummary {
  id: string;
  title: string;
  pinCode: string;
  status: string;
}

interface AnalyticsData {
  sessionId: string;
  sessionTitle: string;
  pinCode: string;
  status: string;
  kpis: {
    totalRegisteredParticipants: number;
    activeParticipants: number;
    quizCompletionRate: number;
    averageClassroomScore: number;
    averageClassroomAccuracy: number;
    averageResponseTime: number;
    highestScore: number;
    lowestScore: number;
    mostDifficultQuestion: { questionCode: string; questionText: string; accuracy: number } | null;
    bestPerformingTopic: { topic: string; accuracy: number; status: string } | null;
    weakestPerformingTopic: { topic: string; accuracy: number; status: string } | null;
  };
  learningGaps: Array<{
    topic: string;
    totalAttempts: number;
    correctAttempts: number;
    accuracy: number;
    status: string;
    recommendation: string;
  }>;
  recommendedRevisionTopics: string[];
  charts: {
    questionAccuracy: Array<{ questionCode: string; accuracy: number; correct: number; incorrect: number; unanswered: number }>;
    topicRadar: Array<{ topic: string; accuracy: number; avgResponseTime: number }>;
    studentHeatmap: Array<{
      studentId: string;
      studentName: string;
      cells: Array<{ questionCode: string; status: 'CORRECT' | 'INCORRECT' | 'UNANSWERED'; points: number }>;
    }>;
    answerDistributionSummary: Array<{ name: string; value: number }>;
    responseTimeDistribution: Array<{ bucket: string; count: number }>;
    leaderboardProgression: Array<{
      questionCode: string;
      rankings: Array<{ studentId: string; studentName: string; rank: number; cumulativeScore: number }>;
    }>;
    scoreHistogram: Array<{ range: string; count: number }>;
    difficultyComparison: Array<{ difficulty: string; accuracy: number; avgResponseTime: number }>;
    questionOptionDistribution: Array<{
      questionCode: string;
      A: number;
      B: number;
      C: number;
      D: number;
      Unanswered: number;
    }>;
    studentComparison: Array<{
      studentId: string;
      studentName: string;
      totalScore: number;
      accuracy: number;
      avgResponseTime: number;
      correctCount: number;
      longestStreak: number;
      strongestTopic: string;
      weakestTopic: string;
      recommendedRevisionTopic: string;
      rank: number;
    }>;
  };
}

interface AnalyticsDashboardProps {
  sessions: SessionSummary[];
  initialSessionId: string;
  onSessionDeleted: (id: string) => void;
}

const PIE_COLORS = ['#10b981', '#f43f5e', '#64748b'];
const LINE_COLORS = ['#22d3ee', '#818cf8', '#f59e0b', '#10b981', '#f43f5e'];

export function AnalyticsDashboard({
  sessions,
  initialSessionId,
  onSessionDeleted,
}: AnalyticsDashboardProps) {
  const [selectedSessionId, setSelectedSessionId] = useState(initialSessionId || sessions[0]?.id || '');
  const [filterStudent, setFilterStudent] = useState('');
  const [filterTopic, setFilterTopic] = useState('');
  const [filterDifficulty, setFilterDifficulty] = useState('');
  const [filterQuestionId, setFilterQuestionId] = useState('');
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [unfilteredStudents, setUnfilteredStudents] = useState<Array<{ studentId: string; studentName: string }>>([]);
  const [unfilteredTopics, setUnfilteredTopics] = useState<string[]>([]);
  const [unfilteredQuestions, setUnfilteredQuestions] = useState<Array<{ questionId: number; questionCode: string }>>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialSessionId) setSelectedSessionId(initialSessionId);
  }, [initialSessionId]);

  useEffect(() => {
    if (!selectedSessionId) return;
    apiRequest<AnalyticsData>(`/api/sessions/${selectedSessionId}/analytics`, { auth: true })
      .then((res) => {
        setUnfilteredStudents(
          res.charts.studentComparison.map((s) => ({
            studentId: s.studentId,
            studentName: s.studentName,
          }))
        );
        setUnfilteredTopics(res.learningGaps.map((g) => g.topic));
        setUnfilteredQuestions(
          res.charts.questionAccuracy.map((q) => ({
            questionId: (q as unknown as { questionId: number }).questionId,
            questionCode: q.questionCode,
          }))
        );
      })
      .catch(() => undefined);
  }, [selectedSessionId]);

  useEffect(() => {
    if (!selectedSessionId) return;
    setLoading(true);
    const params = new URLSearchParams();
    if (filterStudent) params.set('studentId', filterStudent);
    if (filterTopic) params.set('topic', filterTopic);
    if (filterDifficulty) params.set('difficulty', filterDifficulty);
    if (filterQuestionId) params.set('questionId', filterQuestionId);

    apiRequest<AnalyticsData>(
      `/api/sessions/${selectedSessionId}/analytics?${params.toString()}`,
      { auth: true }
    )
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [selectedSessionId, filterStudent, filterTopic, filterDifficulty, filterQuestionId]);

  if (!sessions.length) {
    return (
      <div className="glass-card rounded-3xl p-8 text-center text-slate-300">
        Create and run a quiz session to view live classroom performance analytics.
      </div>
    );
  }

  // Transform leaderboardProgression for Recharts LineChart (top 5 students)
  const topStudentNames = Array.from(
    new Set(
      data?.charts.leaderboardProgression.flatMap((q) =>
        q.rankings.slice(0, 5).map((r) => r.studentName)
      ) || []
    )
  ).slice(0, 5);

  const progressionRows =
    data?.charts.leaderboardProgression.map((q) => {
      const row: Record<string, string | number> = { questionCode: q.questionCode };
      for (const name of topStudentNames) {
        const match = q.rankings.find((r) => r.studentName === name);
        if (match) row[name] = match.cumulativeScore;
      }
      return row;
    }) || [];

  const handleDelete = async () => {
    if (!selectedSessionId) return;
    await apiRequest(`/api/sessions/${selectedSessionId}`, {
      method: 'DELETE',
      auth: true,
    });
    onSessionDeleted(selectedSessionId);
  };

  return (
    <div className="space-y-6">
      {/* Filter & Export Toolbar */}
      <div className="glass-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Filter className="h-4 w-4 text-cyan-400" />
            Session Analytics & Filters
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                downloadProtectedCsv(
                  `/api/sessions/${selectedSessionId}/export/students`,
                  `student-performance-${selectedSessionId.slice(0, 8)}.csv`
                )
              }
              className="flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
            >
              <Download className="h-3.5 w-3.5" /> Student Performance CSV
            </button>
            <button
              type="button"
              onClick={() =>
                downloadProtectedCsv(
                  `/api/sessions/${selectedSessionId}/export/responses`,
                  `detailed-responses-${selectedSessionId.slice(0, 8)}.csv`
                )
              }
              className="flex items-center gap-1.5 rounded-xl border border-cyan-400/50 bg-cyan-500/15 px-3.5 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Detailed Responses CSV
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete Session
            </button>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={selectedSessionId}
            onChange={(e) => setSelectedSessionId(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            aria-label="Filter by session"
          >
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} (PIN {s.pinCode})
              </option>
            ))}
          </select>

          <select
            value={filterStudent}
            onChange={(e) => setFilterStudent(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            aria-label="Filter by student"
          >
            <option value="">All Students</option>
            {unfilteredStudents.map((s) => (
              <option key={s.studentId} value={s.studentId}>
                {s.studentName}
              </option>
            ))}
          </select>

          <select
            value={filterTopic}
            onChange={(e) => setFilterTopic(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            aria-label="Filter by topic"
          >
            <option value="">All Topics</option>
            {unfilteredTopics.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={filterDifficulty}
            onChange={(e) => setFilterDifficulty(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            aria-label="Filter by difficulty"
          >
            <option value="">All Difficulties</option>
            <option value="Easy">Easy</option>
            <option value="Beginner to Intermediate">Beginner to Intermediate</option>
            <option value="Intermediate">Intermediate</option>
          </select>

          <select
            value={filterQuestionId}
            onChange={(e) => setFilterQuestionId(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            aria-label="Filter by question"
          >
            <option value="">All Questions</option>
            {unfilteredQuestions.map((q) => (
              <option key={q.questionId} value={q.questionId}>
                {q.questionCode}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading && <div className="text-center text-sm text-cyan-300">Refreshing analytics...</div>}

      {data && (
        <>
          {/* 11 KPI Cards */}
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
            {[
              { label: 'Registered Participants', val: data.kpis.totalRegisteredParticipants },
              { label: 'Active Connected', val: data.kpis.activeParticipants },
              { label: 'Completion Rate', val: `${data.kpis.quizCompletionRate}%` },
              { label: 'Avg Classroom Score', val: data.kpis.averageClassroomScore.toLocaleString() },
              { label: 'Avg Accuracy', val: `${data.kpis.averageClassroomAccuracy}%` },
              { label: 'Avg Response Time', val: `${data.kpis.averageResponseTime}s` },
              { label: 'Highest Score', val: data.kpis.highestScore.toLocaleString() },
              { label: 'Lowest Score', val: data.kpis.lowestScore.toLocaleString() },
              {
                label: 'Most Difficult Question',
                val: data.kpis.mostDifficultQuestion
                  ? `${data.kpis.mostDifficultQuestion.questionCode} (${data.kpis.mostDifficultQuestion.accuracy}%)`
                  : 'N/A',
              },
              {
                label: 'Best-Performing Topic',
                val: data.kpis.bestPerformingTopic
                  ? `${data.kpis.bestPerformingTopic.topic} (${data.kpis.bestPerformingTopic.accuracy}%)`
                  : 'N/A',
              },
              {
                label: 'Weakest-Performing Topic',
                val: data.kpis.weakestPerformingTopic
                  ? `${data.kpis.weakestPerformingTopic.topic} (${data.kpis.weakestPerformingTopic.accuracy}%)`
                  : 'N/A',
              },
            ].map((kpi) => (
              <div key={kpi.label} className="glass-card rounded-2xl p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {kpi.label}
                </div>
                <div className="mt-1 font-display text-lg font-bold text-white truncate">
                  {kpi.val}
                </div>
              </div>
            ))}
          </div>

          {/* Learning Gap Analysis & Recommended Revision Topics */}
          <div className="glass-card rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-400" />
                Rule-Based Learning Gap Analysis
              </h3>
              {data.recommendedRevisionTopics.length > 0 && (
                <div className="text-xs text-amber-200">
                  Priority Revision: <strong>{data.recommendedRevisionTopics.join(', ')}</strong>
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3">Topic</th>
                    <th className="py-2 pr-3">Accuracy</th>
                    <th className="py-2 pr-3">Classification</th>
                    <th className="py-2">Actionable Recommendation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {data.learningGaps.map((g) => (
                    <tr key={g.topic}>
                      <td className="py-2.5 pr-3 font-semibold text-white">{g.topic}</td>
                      <td className="py-2.5 pr-3 font-mono text-cyan-300">{g.accuracy}%</td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            g.status === 'Critical learning gap'
                              ? 'bg-rose-500/20 text-rose-300'
                              : g.status === 'Requires revision'
                              ? 'bg-amber-500/20 text-amber-300'
                              : g.status === 'Satisfactory understanding'
                              ? 'bg-indigo-500/20 text-indigo-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {g.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-slate-300">{g.recommendation}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 10 Interactive Visualizations Grid */}
          <div className="grid gap-5 lg:grid-cols-2">
            {/* 1. Question-wise Accuracy Bar Chart */}
            <div className="glass-card rounded-2xl p-5">
              <h4 className="font-display text-sm font-bold text-white mb-3">
                1. Question-wise Accuracy (%)
              </h4>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.questionAccuracy}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="questionCode" stroke="#94a3b8" fontSize={11} />
                    <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                    <Tooltip />
                    <Bar dataKey="accuracy" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 2. Topic-wise Performance Radar Chart */}
            <div className="glass-card rounded-2xl p-5">
              <h4 className="font-display text-sm font-bold text-white mb-3">
                2. Topic-wise Performance Radar
              </h4>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={data.charts.topicRadar}>
                    <PolarGrid stroke="#334155" />
                    <PolarAngleAxis dataKey="topic" tick={{ fill: '#cbd5e1', fontSize: 10 }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 10 }} />
                    <Radar
                      name="Accuracy %"
                      dataKey="accuracy"
                      stroke="#818cf8"
                      fill="#6366f1"
                      fillOpacity={0.45}
                    />
                    <Tooltip />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 4. Correct vs Incorrect vs Unanswered */}
            <div className="glass-card rounded-2xl p-5">
              <h4 className="font-display text-sm font-bold text-white mb-3">
                4. Overall Response Status Distribution
              </h4>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.charts.answerDistributionSummary}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      label
                    >
                      {data.charts.answerDistributionSummary.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 5. Response Time Distribution */}
            <div className="glass-card rounded-2xl p-5">
              <h4 className="font-display text-sm font-bold text-white mb-3">
                5. Response Time Distribution
              </h4>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.responseTimeDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="bucket" stroke="#94a3b8" fontSize={11} />
                    <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#a855f7" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 6. Leaderboard Ranking Progression */}
            <div className="glass-card rounded-2xl p-5">
              <h4 className="font-display text-sm font-bold text-white mb-3">
                6. Top-5 Score Progression Across Questions
              </h4>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={progressionRows}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="questionCode" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip />
                    <Legend />
                    {topStudentNames.map((name, i) => (
                      <Line
                        key={name}
                        type="monotone"
                        dataKey={name}
                        stroke={LINE_COLORS[i % LINE_COLORS.length]}
                        strokeWidth={2}
                        dot={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 7. Score Distribution Histogram */}
            <div className="glass-card rounded-2xl p-5">
              <h4 className="font-display text-sm font-bold text-white mb-3">
                7. Score Distribution Histogram
              </h4>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.scoreHistogram}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="range" stroke="#94a3b8" fontSize={11} />
                    <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 8. Difficulty-Level Comparison */}
            <div className="glass-card rounded-2xl p-5">
              <h4 className="font-display text-sm font-bold text-white mb-3">
                8. Difficulty-Level Accuracy Comparison
              </h4>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.difficultyComparison}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="difficulty" stroke="#94a3b8" fontSize={11} />
                    <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                    <Tooltip />
                    <Bar dataKey="accuracy" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 9. Question-wise Answer Option Distribution */}
            <div className="glass-card rounded-2xl p-5">
              <h4 className="font-display text-sm font-bold text-white mb-3">
                9. Question-wise Answer Option Distribution
              </h4>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.questionOptionDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="questionCode" stroke="#94a3b8" fontSize={11} />
                    <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="A" stackId="a" fill="#f43f5e" />
                    <Bar dataKey="B" stackId="a" fill="#3b82f6" />
                    <Bar dataKey="C" stackId="a" fill="#f59e0b" />
                    <Bar dataKey="D" stackId="a" fill="#10b981" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* 3. Student Performance Heatmap */}
          <div className="glass-card rounded-2xl p-5 space-y-3">
            <h4 className="font-display text-sm font-bold text-white">
              3. Student Performance Heatmap (Green = Correct, Red = Incorrect, Slate = Unanswered)
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] font-mono border-collapse">
                <thead>
                  <tr>
                    <th className="p-1.5 text-left text-slate-300">Student</th>
                    {data.charts.questionAccuracy.map((q) => (
                      <th key={q.questionCode} className="p-1 text-center text-slate-400">
                        {q.questionCode}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.charts.studentHeatmap.map((row) => (
                    <tr key={row.studentId} className="border-t border-slate-800/70">
                      <td className="p-1.5 font-sans font-semibold text-white whitespace-nowrap">
                        {row.studentName}
                      </td>
                      {row.cells.map((cell) => (
                        <td
                          key={cell.questionCode}
                          title={`${cell.questionCode}: ${cell.status} (${cell.points} pts)`}
                          className="p-1 text-center"
                        >
                          <div
                            className={`mx-auto h-5 w-5 rounded ${
                              cell.status === 'CORRECT'
                                ? 'bg-emerald-500/80'
                                : cell.status === 'INCORRECT'
                                ? 'bg-rose-500/80'
                                : 'bg-slate-700/70'
                            }`}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 10. Student-wise Performance Comparison Table & Chart */}
          <div className="glass-card rounded-2xl p-5 space-y-4">
            <h4 className="font-display text-sm font-bold text-white">
              10. Student-wise Performance Comparison
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3">Rank</th>
                    <th className="py-2 pr-3">Student</th>
                    <th className="py-2 pr-3">Score</th>
                    <th className="py-2 pr-3">Accuracy</th>
                    <th className="py-2 pr-3">Avg Time</th>
                    <th className="py-2 pr-3">Streak</th>
                    <th className="py-2 pr-3">Strongest Topic</th>
                    <th className="py-2">Recommended Revision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {data.charts.studentComparison.map((st) => (
                    <tr key={st.studentId}>
                      <td className="py-2 pr-3 font-mono font-bold text-cyan-300">#{st.rank}</td>
                      <td className="py-2 pr-3 font-semibold text-white">{st.studentName}</td>
                      <td className="py-2 pr-3 font-mono text-white">{st.totalScore}</td>
                      <td className="py-2 pr-3 font-mono text-emerald-300">{st.accuracy}%</td>
                      <td className="py-2 pr-3 font-mono text-slate-300">{st.avgResponseTime}s</td>
                      <td className="py-2 pr-3 font-mono text-amber-300">{st.longestStreak}</td>
                      <td className="py-2 pr-3 text-slate-300">{st.strongestTopic}</td>
                      <td className="py-2 text-indigo-300">{st.recommendedRevisionTopic}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
