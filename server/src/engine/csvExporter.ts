import { DatabaseSync } from 'node:sqlite';
import { computeSessionAnalytics } from './analyticsEngine.js';

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\r\n');
}

export function generateStudentPerformanceCsv(db: DatabaseSync, sessionId: string): string {
  const analytics = computeSessionAnalytics(db, sessionId);
  const totalQuestionsRow = db
    .prepare('SELECT COUNT(*) as cnt FROM session_questions WHERE session_id = ?')
    .get(sessionId) as { cnt: number };
  const totalQuestions = totalQuestionsRow?.cnt ?? 0;

  const participantStats = db
    .prepare(
      `SELECT sp.student_id, sp.student_name, sp.longest_streak,
              sc.total_score, sc.correct_count, sc.incorrect_count, sc.unanswered_count,
              sc.average_response_time, sc.accuracy_percentage, sc.current_rank
       FROM session_participants sp
       JOIN scores sc ON sc.session_id = sp.session_id AND sc.student_id = sp.student_id
       WHERE sp.session_id = ?
       ORDER BY sc.current_rank ASC, sc.total_score DESC`
    )
    .all(sessionId) as Array<{
    student_id: string;
    student_name: string;
    longest_streak: number;
    total_score: number;
    correct_count: number;
    incorrect_count: number;
    unanswered_count: number;
    average_response_time: number;
    accuracy_percentage: number;
    current_rank: number;
  }>;

  const comparisonMap = new Map(
    analytics.charts.studentComparison.map((s) => [s.studentId, s])
  );

  const headers = [
    'Session_ID',
    'Student_ID',
    'Student_Name',
    'Total_Questions',
    'Questions_Attempted',
    'Correct_Answers',
    'Incorrect_Answers',
    'Unanswered_Questions',
    'Accuracy_Percentage',
    'Total_Score',
    'Average_Response_Time',
    'Longest_Streak',
    'Final_Rank',
    'Strongest_Topic',
    'Weakest_Topic',
    'Recommended_Revision_Topic',
  ];

  const rows = participantStats.map((p, idx) => {
    const comp = comparisonMap.get(p.student_id);
    const attempted = p.correct_count + p.incorrect_count;
    const unanswered = Math.max(0, totalQuestions - attempted);
    return [
      sessionId,
      p.student_id,
      p.student_name,
      totalQuestions,
      attempted,
      p.correct_count,
      p.incorrect_count,
      unanswered,
      p.accuracy_percentage,
      p.total_score,
      p.average_response_time,
      p.longest_streak,
      p.current_rank > 0 ? p.current_rank : idx + 1,
      comp?.strongestTopic ?? 'N/A',
      comp?.weakestTopic ?? 'N/A',
      comp?.recommendedRevisionTopic ?? 'N/A',
    ];
  });

  return toCsv(headers, rows);
}

export function generateDetailedResponsesCsv(db: DatabaseSync, sessionId: string): string {
  const rowsData = db
    .prepare(
      `SELECT sp.student_id, sp.student_name,
              q.question_code, q.question_text, q.topic, q.difficulty,
              sr.selected_option_key, sr.response_status, sr.response_time_seconds,
              sr.base_points, sr.speed_bonus, sr.streak_bonus, sr.total_points,
              (SELECT option_key FROM question_options qo WHERE qo.question_id = q.id AND qo.is_correct = 1 LIMIT 1) as correct_answer
       FROM session_participants sp
       CROSS JOIN session_questions sq ON sq.session_id = sp.session_id
       JOIN questions q ON q.id = sq.question_id
       LEFT JOIN student_responses sr ON sr.session_question_id = sq.id AND sr.student_id = sp.student_id
       WHERE sp.session_id = ?
       ORDER BY sp.student_name ASC, sq.order_index ASC`
    )
    .all(sessionId) as Array<{
    student_id: string;
    student_name: string;
    question_code: string;
    question_text: string;
    topic: string;
    difficulty: string;
    selected_option_key: string | null;
    response_status: string | null;
    response_time_seconds: number | null;
    base_points: number | null;
    speed_bonus: number | null;
    streak_bonus: number | null;
    total_points: number | null;
    correct_answer: string;
  }>;

  const headers = [
    'Session_ID',
    'Student_ID',
    'Student_Name',
    'Question_ID',
    'Question_Text',
    'Topic',
    'Difficulty',
    'Selected_Answer',
    'Correct_Answer',
    'Response_Status',
    'Response_Time_Seconds',
    'Base_Points',
    'Speed_Bonus',
    'Streak_Bonus',
    'Total_Points',
  ];

  const rows = rowsData.map((r) => [
    sessionId,
    r.student_id,
    r.student_name,
    r.question_code,
    r.question_text,
    r.topic,
    r.difficulty,
    r.selected_option_key ?? 'NONE',
    r.correct_answer ?? 'A',
    r.response_status ?? 'UNANSWERED',
    r.response_time_seconds ?? 0,
    r.base_points ?? 0,
    r.speed_bonus ?? 0,
    r.streak_bonus ?? 0,
    r.total_points ?? 0,
  ]);

  return toCsv(headers, rows);
}
