import { DatabaseSync } from 'node:sqlite';
import { BadgeAward } from '../types/quiz.js';

const ATTENTION_TOPICS = new Set([
  'Attention',
  'Self-Attention',
  'Query',
  'Key',
  'Value',
  'Multi-Head Attention',
  'Masked Attention',
  'Softmax',
  'Attention Weights',
]);

const ARCHITECTURE_TOPICS = new Set([
  'Encoder',
  'Decoder',
  'Encoder-Only Architecture',
  'Decoder-Only Architecture',
  'Encoder-Decoder Architecture',
  'Residual Connections',
  'Layer Normalization',
  'Feed-Forward Neural Network',
]);

export function evaluateAndSaveBadges(
  db: DatabaseSync,
  sessionId: string
): Record<string, BadgeAward[]> {
  const participants = db
    .prepare(
      `SELECT sp.student_id, sp.student_name, sp.longest_streak,
              sc.correct_count, sc.incorrect_count, sc.unanswered_count,
              sc.accuracy_percentage, sc.average_response_time
       FROM session_participants sp
       JOIN scores sc ON sc.session_id = sp.session_id AND sc.student_id = sp.student_id
       WHERE sp.session_id = ?`
    )
    .all(sessionId) as Array<{
    student_id: string;
    student_name: string;
    longest_streak: number;
    correct_count: number;
    incorrect_count: number;
    unanswered_count: number;
    accuracy_percentage: number;
    average_response_time: number;
  }>;

  const totalQuestionsRow = db
    .prepare('SELECT COUNT(*) as cnt FROM session_questions WHERE session_id = ?')
    .get(sessionId) as { cnt: number };
  const totalQuestions = totalQuestionsRow?.cnt ?? 0;

  // Find fastest average correct-answer response time among students with >=1 correct answer
  const correctTimeRows = db
    .prepare(
      `SELECT student_id, AVG(response_time_seconds) as avg_correct_time, COUNT(*) as cnt
       FROM student_responses
       WHERE session_id = ? AND response_status = 'CORRECT'
       GROUP BY student_id`
    )
    .all(sessionId) as Array<{ student_id: string; avg_correct_time: number; cnt: number }>;

  let fastestStudentId: string | null = null;
  let minAvgTime = Infinity;
  for (const row of correctTimeRows) {
    if (row.cnt > 0 && row.avg_correct_time < minAvgTime) {
      minAvgTime = row.avg_correct_time;
      fastestStudentId = row.student_id;
    }
  }

  const responsesByStudent = db
    .prepare(
      `SELECT sr.student_id, sr.is_correct, q.topic
       FROM student_responses sr
       JOIN session_questions sq ON sq.id = sr.session_question_id
       JOIN questions q ON q.id = sq.question_id
       WHERE sr.session_id = ?`
    )
    .all(sessionId) as Array<{ student_id: string; is_correct: number; topic: string }>;

  const sessionQuestionsTopics = db
    .prepare(
      `SELECT q.topic FROM session_questions sq
       JOIN questions q ON q.id = sq.question_id
       WHERE sq.session_id = ?`
    )
    .all(sessionId) as Array<{ topic: string }>;

  const hasAttentionQuestions = sessionQuestionsTopics.some((t) => ATTENTION_TOPICS.has(t.topic));
  const hasArchQuestions = sessionQuestionsTopics.some((t) => ARCHITECTURE_TOPICS.has(t.topic));

  const insertBadge = db.prepare(`
    INSERT OR IGNORE INTO achievements (session_id, student_id, badge_code, badge_name, badge_description)
    VALUES (?, ?, ?, ?, ?)
  `);

  const awarded: Record<string, BadgeAward[]> = {};

  for (const p of participants) {
    const badges: BadgeAward[] = [];
    const studentRes = responsesByStudent.filter((r) => r.student_id === p.student_id);

    // 1. Transformer Rookie: Complete the first quiz
    badges.push({
      badgeCode: 'TRANSFORMER_ROOKIE',
      badgeName: 'Transformer Rookie',
      badgeDescription: 'Completed a Transformer Quest live quiz session.',
    });

    // 2. Attention Master: Answer all attention-related questions correctly
    if (hasAttentionQuestions) {
      const attentionCount = sessionQuestionsTopics.filter((t) =>
        ATTENTION_TOPICS.has(t.topic)
      ).length;
      const attentionCorrect = studentRes.filter(
        (r) => ATTENTION_TOPICS.has(r.topic) && r.is_correct === 1
      ).length;
      if (attentionCount > 0 && attentionCorrect === attentionCount) {
        badges.push({
          badgeCode: 'ATTENTION_MASTER',
          badgeName: 'Attention Master',
          badgeDescription: 'Answered every attention-related question correctly.',
        });
      }
    }

    // 3. Speed Champion: Fastest average correct-answer response time
    if (fastestStudentId === p.student_id) {
      badges.push({
        badgeCode: 'SPEED_CHAMPION',
        badgeName: 'Speed Champion',
        badgeDescription: 'Achieved the fastest average correct-answer response time.',
      });
    }

    // 4. Perfect Score: Achieve 100% accuracy
    if (totalQuestions > 0 && p.correct_count === totalQuestions) {
      badges.push({
        badgeCode: 'PERFECT_SCORE',
        badgeName: 'Perfect Score',
        badgeDescription: 'Achieved 100% accuracy across all questions in the quiz.',
      });
    }

    // 5. Streak Master: Answer 5 consecutive questions correctly
    if (p.longest_streak >= 5) {
      badges.push({
        badgeCode: 'STREAK_MASTER',
        badgeName: 'Streak Master',
        badgeDescription: 'Answered 5 consecutive questions correctly.',
      });
    }

    // 6. Architecture Expert: Answer all architecture-related questions correctly
    if (hasArchQuestions) {
      const archCount = sessionQuestionsTopics.filter((t) =>
        ARCHITECTURE_TOPICS.has(t.topic)
      ).length;
      const archCorrect = studentRes.filter(
        (r) => ARCHITECTURE_TOPICS.has(r.topic) && r.is_correct === 1
      ).length;
      if (archCount > 0 && archCorrect === archCount) {
        badges.push({
          badgeCode: 'ARCHITECTURE_EXPERT',
          badgeName: 'Architecture Expert',
          badgeDescription: 'Answered every architecture-related question correctly.',
        });
      }
    }

    for (const b of badges) {
      insertBadge.run(sessionId, p.student_id, b.badgeCode, b.badgeName, b.badgeDescription);
    }
    awarded[p.student_id] = badges;
  }

  return awarded;
}
