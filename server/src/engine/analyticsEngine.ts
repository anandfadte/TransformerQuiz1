import { DatabaseSync } from 'node:sqlite';
import { DifficultyLevel } from '../types/quiz.js';

export type GapCategory =
  | 'Critical learning gap'
  | 'Requires revision'
  | 'Satisfactory understanding'
  | 'Strong understanding';

export function classifyAccuracyGap(accuracyPct: number): GapCategory {
  if (accuracyPct < 40) return 'Critical learning gap';
  if (accuracyPct < 60) return 'Requires revision';
  if (accuracyPct < 80) return 'Satisfactory understanding';
  return 'Strong understanding';
}

export interface AnalyticsFilter {
  studentId?: string;
  topic?: string;
  difficulty?: DifficultyLevel;
  questionId?: number;
}

export interface SessionAnalyticsReport {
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
    mostDifficultQuestion: {
      questionCode: string;
      questionText: string;
      accuracy: number;
    } | null;
    bestPerformingTopic: { topic: string; accuracy: number; status: GapCategory } | null;
    weakestPerformingTopic: { topic: string; accuracy: number; status: GapCategory } | null;
  };
  learningGaps: Array<{
    topic: string;
    totalAttempts: number;
    correctAttempts: number;
    accuracy: number;
    status: GapCategory;
    recommendation: string;
  }>;
  recommendedRevisionTopics: string[];
  charts: {
    questionAccuracy: Array<{
      questionId: number;
      questionCode: string;
      topic: string;
      difficulty: string;
      accuracy: number;
      correct: number;
      incorrect: number;
      unanswered: number;
    }>;
    topicRadar: Array<{
      topic: string;
      accuracy: number;
      avgResponseTime: number;
      attempts: number;
    }>;
    studentHeatmap: Array<{
      studentId: string;
      studentName: string;
      cells: Array<{
        questionCode: string;
        status: 'CORRECT' | 'INCORRECT' | 'UNANSWERED';
        points: number;
      }>;
    }>;
    answerDistributionSummary: Array<{
      name: 'Correct' | 'Incorrect' | 'Unanswered';
      value: number;
    }>;
    responseTimeDistribution: Array<{
      bucket: string;
      count: number;
    }>;
    leaderboardProgression: Array<{
      questionCode: string;
      rankings: Array<{ studentId: string; studentName: string; rank: number; cumulativeScore: number }>;
    }>;
    scoreHistogram: Array<{
      range: string;
      count: number;
    }>;
    difficultyComparison: Array<{
      difficulty: string;
      accuracy: number;
      avgResponseTime: number;
      totalResponses: number;
    }>;
    questionOptionDistribution: Array<{
      questionCode: string;
      questionText: string;
      correctKey: string;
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

export function computeSessionAnalytics(
  db: DatabaseSync,
  sessionId: string,
  filter: AnalyticsFilter = {}
): SessionAnalyticsReport {
  const session = db
    .prepare('SELECT id, title, pin_code, status FROM quiz_sessions WHERE id = ?')
    .get(sessionId) as
    | { id: string; title: string; pin_code: string; status: string }
    | undefined;

  if (!session) {
    throw new Error('Quiz session not found');
  }

  const allParticipants = db
    .prepare(
      `SELECT sp.student_id, sp.student_name, sp.is_connected, sp.longest_streak,
              sc.total_score, sc.correct_count, sc.incorrect_count, sc.unanswered_count,
              sc.average_response_time, sc.accuracy_percentage, sc.current_rank
       FROM session_participants sp
       JOIN scores sc ON sc.session_id = sp.session_id AND sc.student_id = sp.student_id
       WHERE sp.session_id = ?
       ORDER BY sc.total_score DESC, sc.correct_count DESC, sc.cumulative_correct_time ASC`
    )
    .all(sessionId) as Array<{
    student_id: string;
    student_name: string;
    is_connected: number;
    longest_streak: number;
    total_score: number;
    correct_count: number;
    incorrect_count: number;
    unanswered_count: number;
    average_response_time: number;
    accuracy_percentage: number;
    current_rank: number;
  }>;

  const sessionQuestions = db
    .prepare(
      `SELECT sq.id as sq_id, sq.order_index, sq.timer_seconds, sq.shuffled_options_json,
              q.id as question_id, q.question_code, q.topic, q.difficulty, q.question_text
       FROM session_questions sq
       JOIN questions q ON q.id = sq.question_id
       WHERE sq.session_id = ?
       ORDER BY sq.order_index ASC`
    )
    .all(sessionId) as Array<{
    sq_id: number;
    order_index: number;
    timer_seconds: number;
    shuffled_options_json: string;
    question_id: number;
    question_code: string;
    topic: string;
    difficulty: DifficultyLevel;
    question_text: string;
  }>;

  const correctOptionRows = db
    .prepare('SELECT question_id, option_key FROM question_options WHERE is_correct = 1')
    .all() as Array<{ question_id: number; option_key: string }>;
  const correctKeyByQuestionId = new Map<number, string>();
  for (const r of correctOptionRows) {
    correctKeyByQuestionId.set(r.question_id, r.option_key);
  }

  const allResponses = db
    .prepare(
      `SELECT sr.session_question_id, sr.student_id, sr.selected_option_key,
              sr.is_correct, sr.response_status, sr.response_time_seconds,
              sr.base_points, sr.speed_bonus, sr.streak_bonus, sr.total_points
       FROM student_responses sr
       WHERE sr.session_id = ?`
    )
    .all(sessionId) as Array<{
    session_question_id: number;
    student_id: string;
    selected_option_key: string | null;
    is_correct: number;
    response_status: 'CORRECT' | 'INCORRECT' | 'UNANSWERED';
    response_time_seconds: number;
    base_points: number;
    speed_bonus: number;
    streak_bonus: number;
    total_points: number;
  }>;

  // Apply filters
  const filteredParticipants = filter.studentId
    ? allParticipants.filter((p) => p.student_id === filter.studentId)
    : allParticipants;

  const filteredQuestions = sessionQuestions.filter((q) => {
    if (filter.topic && q.topic !== filter.topic) return false;
    if (filter.difficulty && q.difficulty !== filter.difficulty) return false;
    if (filter.questionId && q.question_id !== filter.questionId) return false;
    return true;
  });

  const allowedParticipantIds = new Set(filteredParticipants.map((p) => p.student_id));
  const allowedSqIds = new Set(filteredQuestions.map((q) => q.sq_id));

  const filteredResponses = allResponses.filter(
    (r) => allowedParticipantIds.has(r.student_id) && allowedSqIds.has(r.session_question_id)
  );

  // KPI metrics (session-wide or filtered)
  const totalRegisteredParticipants = allParticipants.length;
  const activeParticipants = allParticipants.filter((p) => p.is_connected === 1).length;

  const totalPossibleResponses = filteredParticipants.length * filteredQuestions.length;
  const attemptedResponses = filteredResponses.filter((r) => r.response_status !== 'UNANSWERED');
  const quizCompletionRate =
    totalPossibleResponses > 0
      ? Number(((attemptedResponses.length / totalPossibleResponses) * 100).toFixed(1))
      : 0;

  const participantScores = filteredParticipants.map((p) => p.total_score);
  const averageClassroomScore =
    participantScores.length > 0
      ? Math.round(participantScores.reduce((a, b) => a + b, 0) / participantScores.length)
      : 0;
  const highestScore = participantScores.length > 0 ? Math.max(...participantScores) : 0;
  const lowestScore = participantScores.length > 0 ? Math.min(...participantScores) : 0;

  const correctTotal = filteredResponses.filter((r) => r.response_status === 'CORRECT').length;
  const incorrectTotal = filteredResponses.filter((r) => r.response_status === 'INCORRECT').length;
  const unansweredTotal = Math.max(
    0,
    totalPossibleResponses - correctTotal - incorrectTotal
  );

  const averageClassroomAccuracy =
    totalPossibleResponses > 0
      ? Number(((correctTotal / totalPossibleResponses) * 100).toFixed(1))
      : 0;

  const averageResponseTime =
    attemptedResponses.length > 0
      ? Number(
          (
            attemptedResponses.reduce((sum, r) => sum + r.response_time_seconds, 0) /
            attemptedResponses.length
          ).toFixed(2)
        )
      : 0;

  // Question-wise accuracy + option distribution
  const questionAccuracy = filteredQuestions.map((q) => {
    const qRes = filteredResponses.filter((r) => r.session_question_id === q.sq_id);
    const correct = qRes.filter((r) => r.response_status === 'CORRECT').length;
    const incorrect = qRes.filter((r) => r.response_status === 'INCORRECT').length;
    const total = Math.max(filteredParticipants.length, qRes.length);
    const unanswered = Math.max(0, total - correct - incorrect);
    const accuracy = total > 0 ? Number(((correct / total) * 100).toFixed(1)) : 0;
    return {
      questionId: q.question_id,
      questionCode: q.question_code,
      topic: q.topic,
      difficulty: q.difficulty,
      questionText: q.question_text,
      accuracy,
      correct,
      incorrect,
      unanswered,
    };
  });

  const sortedByDifficulty = [...questionAccuracy].sort((a, b) => a.accuracy - b.accuracy);
  const mostDifficultQuestion =
    sortedByDifficulty.length > 0 && totalPossibleResponses > 0
      ? {
          questionCode: sortedByDifficulty[0].questionCode,
          questionText: sortedByDifficulty[0].questionText,
          accuracy: sortedByDifficulty[0].accuracy,
        }
      : null;

  // Topic-wise analytics & learning gaps
  const topicMap = new Map<
    string,
    { attempts: number; correct: number; totalTime: number; timedCount: number }
  >();
  for (const q of filteredQuestions) {
    if (!topicMap.has(q.topic)) {
      topicMap.set(q.topic, { attempts: 0, correct: 0, totalTime: 0, timedCount: 0 });
    }
    const bucket = topicMap.get(q.topic)!;
    const qRes = filteredResponses.filter((r) => r.session_question_id === q.sq_id);
    const totalForQ = Math.max(filteredParticipants.length, qRes.length);
    bucket.attempts += totalForQ;
    bucket.correct += qRes.filter((r) => r.response_status === 'CORRECT').length;
    for (const r of qRes) {
      if (r.response_status !== 'UNANSWERED') {
        bucket.totalTime += r.response_time_seconds;
        bucket.timedCount += 1;
      }
    }
  }

  const topicRadar = Array.from(topicMap.entries()).map(([topic, stats]) => {
    const accuracy =
      stats.attempts > 0 ? Number(((stats.correct / stats.attempts) * 100).toFixed(1)) : 0;
    const avgTime =
      stats.timedCount > 0 ? Number((stats.totalTime / stats.timedCount).toFixed(2)) : 0;
    return { topic, accuracy, avgResponseTime: avgTime, attempts: stats.attempts };
  });

  const learningGaps = topicRadar.map((t) => {
    const status = classifyAccuracyGap(t.accuracy);
    let recommendation = `Continue reinforcing ${t.topic} with interactive examples.`;
    if (status === 'Critical learning gap') {
      recommendation = `Re-teach ${t.topic} concepts using the Interactive Playground and follow up with Practice Mode.`;
    } else if (status === 'Requires revision') {
      recommendation = `Schedule a brief revision walkthrough on ${t.topic} focusing on common misconceptions.`;
    } else if (status === 'Satisfactory understanding') {
      recommendation = `Encourage students to solidify ${t.topic} through scenario-based questions.`;
    }
    return {
      topic: t.topic,
      totalAttempts: t.attempts,
      correctAttempts: Math.round((t.accuracy / 100) * t.attempts),
      accuracy: t.accuracy,
      status,
      recommendation,
    };
  });

  const sortedTopics = [...learningGaps].sort((a, b) => b.accuracy - a.accuracy);
  const bestPerformingTopic =
    sortedTopics.length > 0 && totalPossibleResponses > 0
      ? {
          topic: sortedTopics[0].topic,
          accuracy: sortedTopics[0].accuracy,
          status: sortedTopics[0].status,
        }
      : null;
  const weakestPerformingTopic =
    sortedTopics.length > 0 && totalPossibleResponses > 0
      ? {
          topic: sortedTopics[sortedTopics.length - 1].topic,
          accuracy: sortedTopics[sortedTopics.length - 1].accuracy,
          status: sortedTopics[sortedTopics.length - 1].status,
        }
      : null;

  const recommendedRevisionTopics = learningGaps
    .filter((g) => g.accuracy < 60)
    .sort((a, b) => a.accuracy - b.accuracy)
    .map((g) => g.topic);

  // Student heatmap
  const responseLookup = new Map<string, (typeof filteredResponses)[0]>();
  for (const r of filteredResponses) {
    responseLookup.set(`${r.student_id}::${r.session_question_id}`, r);
  }

  const studentHeatmap = filteredParticipants.map((p) => ({
    studentId: p.student_id,
    studentName: p.student_name,
    cells: filteredQuestions.map((q) => {
      const r = responseLookup.get(`${p.student_id}::${q.sq_id}`);
      return {
        questionCode: q.question_code,
        status: r ? r.response_status : ('UNANSWERED' as const),
        points: r ? r.total_points : 0,
      };
    }),
  }));

  // Response time distribution
  const timeBuckets = [
    { label: '0-5s', min: 0, max: 5, count: 0 },
    { label: '5-10s', min: 5, max: 10, count: 0 },
    { label: '10-20s', min: 10, max: 20, count: 0 },
    { label: '20-30s', min: 20, max: 30, count: 0 },
    { label: '30s+', min: 30, max: Infinity, count: 0 },
  ];
  for (const r of attemptedResponses) {
    const t = r.response_time_seconds;
    const b = timeBuckets.find((tb) => t >= tb.min && t < tb.max) || timeBuckets[timeBuckets.length - 1];
    b.count += 1;
  }

  // Score distribution histogram
  const scoreRanges = [
    { label: '0-999', min: 0, max: 1000, count: 0 },
    { label: '1k-2.9k', min: 1000, max: 3000, count: 0 },
    { label: '3k-5.9k', min: 3000, max: 6000, count: 0 },
    { label: '6k-9.9k', min: 6000, max: 10000, count: 0 },
    { label: '10k+', min: 10000, max: Infinity, count: 0 },
  ];
  for (const p of filteredParticipants) {
    const b =
      scoreRanges.find((sr) => p.total_score >= sr.min && p.total_score < sr.max) ||
      scoreRanges[scoreRanges.length - 1];
    b.count += 1;
  }

  // Difficulty comparison
  const diffLevels: DifficultyLevel[] = ['Easy', 'Beginner to Intermediate', 'Intermediate'];
  const difficultyComparison = diffLevels.map((diff) => {
    const qs = filteredQuestions.filter((q) => q.difficulty === diff);
    const sqIds = new Set(qs.map((q) => q.sq_id));
    const res = filteredResponses.filter((r) => sqIds.has(r.session_question_id));
    const total = filteredParticipants.length * qs.length;
    const correct = res.filter((r) => r.response_status === 'CORRECT').length;
    const att = res.filter((r) => r.response_status !== 'UNANSWERED');
    return {
      difficulty: diff,
      accuracy: total > 0 ? Number(((correct / total) * 100).toFixed(1)) : 0,
      avgResponseTime:
        att.length > 0
          ? Number((att.reduce((s, r) => s + r.response_time_seconds, 0) / att.length).toFixed(2))
          : 0,
      totalResponses: total,
    };
  });

  // Question-wise option distribution (mapped back to original option keys A/B/C/D or display)
  const questionOptionDistribution = filteredQuestions.map((q) => {
    const qRes = filteredResponses.filter((r) => r.session_question_id === q.sq_id);
    let A = 0;
    let B = 0;
    let C = 0;
    let D = 0;
    for (const r of qRes) {
      if (r.selected_option_key === 'A') A++;
      else if (r.selected_option_key === 'B') B++;
      else if (r.selected_option_key === 'C') C++;
      else if (r.selected_option_key === 'D') D++;
    }
    const Unanswered = Math.max(0, filteredParticipants.length - (A + B + C + D));
    return {
      questionCode: q.question_code,
      questionText: q.question_text,
      correctKey: correctKeyByQuestionId.get(q.question_id) || 'A',
      A,
      B,
      C,
      D,
      Unanswered,
    };
  });

  // Leaderboard ranking progression across questions
  const cumulativeByStudent = new Map<string, { score: number; correct: number; time: number }>();
  for (const p of filteredParticipants) {
    cumulativeByStudent.set(p.student_id, { score: 0, correct: 0, time: 0 });
  }

  const leaderboardProgression = filteredQuestions.map((q) => {
    for (const p of filteredParticipants) {
      const r = responseLookup.get(`${p.student_id}::${q.sq_id}`);
      const cur = cumulativeByStudent.get(p.student_id)!;
      if (r) {
        cur.score += r.total_points;
        if (r.response_status === 'CORRECT') {
          cur.correct += 1;
          cur.time += r.response_time_seconds;
        }
      }
    }
    const snapshot = filteredParticipants
      .map((p) => {
        const cur = cumulativeByStudent.get(p.student_id)!;
        return {
          studentId: p.student_id,
          studentName: p.student_name,
          cumulativeScore: cur.score,
          correct: cur.correct,
          time: cur.time,
        };
      })
      .sort((a, b) => {
        if (b.cumulativeScore !== a.cumulativeScore) return b.cumulativeScore - a.cumulativeScore;
        if (b.correct !== a.correct) return b.correct - a.correct;
        return a.time - b.time;
      })
      .slice(0, 10)
      .map((s, idx) => ({
        studentId: s.studentId,
        studentName: s.studentName,
        rank: idx + 1,
        cumulativeScore: s.cumulativeScore,
      }));

    return {
      questionCode: q.question_code,
      rankings: snapshot,
    };
  });

  // Student-wise performance comparison + per-student strongest/weakest/revision topics
  const studentComparison = filteredParticipants.map((p, idx) => {
    const stuTopicStats = new Map<string, { total: number; correct: number }>();
    for (const q of sessionQuestions) {
      if (!stuTopicStats.has(q.topic)) {
        stuTopicStats.set(q.topic, { total: 0, correct: 0 });
      }
      const st = stuTopicStats.get(q.topic)!;
      st.total += 1;
      const r = allResponses.find(
        (resp) => resp.student_id === p.student_id && resp.session_question_id === q.sq_id
      );
      if (r && r.response_status === 'CORRECT') {
        st.correct += 1;
      }
    }
    const topicRates = Array.from(stuTopicStats.entries()).map(([topic, st]) => ({
      topic,
      rate: st.total > 0 ? st.correct / st.total : 0,
    }));
    topicRates.sort((a, b) => b.rate - a.rate);
    const strongestTopic = topicRates[0]?.topic || 'N/A';
    const weakestTopic = topicRates[topicRates.length - 1]?.topic || 'N/A';
    const needsRevision = topicRates.filter((t) => t.rate < 0.6).map((t) => t.topic);

    return {
      studentId: p.student_id,
      studentName: p.student_name,
      totalScore: p.total_score,
      accuracy: p.accuracy_percentage,
      avgResponseTime: p.average_response_time,
      correctCount: p.correct_count,
      longestStreak: p.longest_streak,
      strongestTopic,
      weakestTopic,
      recommendedRevisionTopic:
        needsRevision.length > 0 ? needsRevision[needsRevision.length - 1] : 'None (Strong Mastery)',
      rank: p.current_rank > 0 ? p.current_rank : idx + 1,
    };
  });

  return {
    sessionId: session.id,
    sessionTitle: session.title,
    pinCode: session.pin_code,
    status: session.status,
    kpis: {
      totalRegisteredParticipants,
      activeParticipants,
      quizCompletionRate,
      averageClassroomScore,
      averageClassroomAccuracy,
      averageResponseTime,
      highestScore,
      lowestScore,
      mostDifficultQuestion,
      bestPerformingTopic,
      weakestPerformingTopic,
    },
    learningGaps,
    recommendedRevisionTopics,
    charts: {
      questionAccuracy: questionAccuracy.map(({ questionText: _qt, ...rest }) => rest),
      topicRadar,
      studentHeatmap,
      answerDistributionSummary: [
        { name: 'Correct', value: correctTotal },
        { name: 'Incorrect', value: incorrectTotal },
        { name: 'Unanswered', value: unansweredTotal },
      ],
      responseTimeDistribution: timeBuckets.map((b) => ({ bucket: b.label, count: b.count })),
      leaderboardProgression,
      scoreHistogram: scoreRanges.map((b) => ({ range: b.label, count: b.count })),
      difficultyComparison,
      questionOptionDistribution,
      studentComparison,
    },
  };
}
