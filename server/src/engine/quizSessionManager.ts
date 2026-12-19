import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { Server as SocketIOServer } from 'socket.io';
import {
  BadgeAward,
  LeaderboardEntry,
  QuestionOptionRecord,
  QuestionRecord,
  SessionSettings,
  SessionStatus,
  ShuffledOption,
} from '../types/quiz.js';
import { evaluateAndSaveBadges } from './badgeEngine.js';
import { generateUniquePin } from './pinGenerator.js';
import { calculateQuestionScore, rankLeaderboardEntries } from './scoringEngine.js';
import { assertValidTransition } from './stateMachine.js';

interface ActiveTimerHandle {
  timeout: NodeJS.Timeout;
  deadlineMs: number;
}

export interface SessionQuestionView {
  sessionQuestionId: number;
  orderIndex: number;
  totalQuestions: number;
  questionId: number;
  questionCode: string;
  questionType: 'mcq' | 'activity';
  activityType: string | null;
  topic: string;
  difficulty: string;
  questionText: string;
  timerSeconds: number;
  visualType: string | null;
  activityConfig: Record<string, unknown> | null;
  options: ShuffledOption[];
}

export interface CreateSessionInput {
  hostId: number;
  title: string;
  questionIds: number[];
  settings: SessionSettings;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class QuizSessionManager {
  private db: DatabaseSync;
  private io: SocketIOServer | null = null;
  private activeTimers = new Map<string, ActiveTimerHandle>();

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  public attachIO(io: SocketIOServer): void {
    this.io = io;
  }

  public createSession(input: CreateSessionInput): {
    sessionId: string;
    pinCode: string;
    status: SessionStatus;
    questionCount: number;
  } {
    if (!input.questionIds.length) {
      throw new Error('At least one question must be selected to create a quiz session');
    }

    const sessionId = crypto.randomUUID();
    const pinCode = generateUniquePin(this.db);

    const placeholders = input.questionIds.map(() => '?').join(',');
    const questions = this.db
      .prepare(`SELECT * FROM questions WHERE id IN (${placeholders})`)
      .all(...input.questionIds) as unknown as QuestionRecord[];

    if (questions.length === 0) {
      throw new Error('No valid questions found for session');
    }

    // Preserve requested order unless randomizeQuestions is true
    const byId = new Map(questions.map((q) => [q.id, q]));
    let orderedQuestions = input.questionIds
      .map((id) => byId.get(id))
      .filter((q): q is QuestionRecord => Boolean(q));

    if (input.settings.randomizeQuestions) {
      orderedQuestions = shuffleArray(orderedQuestions);
    }

    const getOpts = this.db.prepare(
      'SELECT * FROM question_options WHERE question_id = ? ORDER BY display_order ASC'
    );

    this.db.exec('BEGIN;');
    try {
      this.db
        .prepare(
          `INSERT INTO quiz_sessions (id, host_id, title, pin_code, status, settings_json, current_question_index)
           VALUES (?, ?, ?, ?, 'CREATED', ?, -1)`
        )
        .run(sessionId, input.hostId, input.title, pinCode, JSON.stringify(input.settings));

      const insertSQ = this.db.prepare(`
        INSERT INTO session_questions (session_id, question_id, order_index, timer_seconds, shuffled_options_json)
        VALUES (?, ?, ?, ?, ?)
      `);

      const displayKeys: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];

      orderedQuestions.forEach((q, idx) => {
        const rawOptions = getOpts.all(q.id) as unknown as QuestionOptionRecord[];
        const prepared =
          input.settings.randomizeOptions && q.question_type === 'mcq'
            ? shuffleArray(rawOptions)
            : rawOptions;

        const shuffledOptions: ShuffledOption[] = prepared.map((opt, optIdx) => ({
          displayKey: displayKeys[optIdx] || opt.option_key,
          originalKey: opt.option_key,
          text: opt.option_text,
        }));

        const timer =
          input.settings.defaultTimerOverride && input.settings.defaultTimerOverride >= 5
            ? input.settings.defaultTimerOverride
            : q.default_timer_seconds;

        insertSQ.run(sessionId, q.id, idx, timer, JSON.stringify(shuffledOptions));
      });

      this.db.exec('COMMIT;');
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }

    // Automatically open lobby after creation
    this.transitionState(sessionId, 'LOBBY');

    return {
      sessionId,
      pinCode,
      status: 'LOBBY',
      questionCount: orderedQuestions.length,
    };
  }

  public getSessionById(sessionId: string) {
    return this.db
      .prepare('SELECT * FROM quiz_sessions WHERE id = ?')
      .get(sessionId) as
      | {
          id: string;
          host_id: number;
          title: string;
          pin_code: string;
          status: SessionStatus;
          settings_json: string;
          current_question_index: number;
          question_started_at_ms: number | null;
          paused_remaining_ms: number | null;
          created_at: string;
          started_at: string | null;
          completed_at: string | null;
        }
      | undefined;
  }

  public getSessionByPin(pinCode: string) {
    return this.db
      .prepare('SELECT * FROM quiz_sessions WHERE pin_code = ?')
      .get(pinCode) as ReturnType<QuizSessionManager['getSessionById']>;
  }

  public registerOrReconnectStudent(params: {
    pinCode: string;
    studentName: string;
    reconnectToken?: string;
    socketId?: string;
  }): {
    sessionId: string;
    studentId: string;
    studentName: string;
    reconnectToken: string;
    reconnected: boolean;
    sessionStatus: SessionStatus;
  } {
    const session = this.getSessionByPin(params.pinCode);
    if (!session) {
      throw new Error('Invalid game PIN. Please check the 6-digit code and try again.');
    }
    if (session.status === 'COMPLETED') {
      throw new Error('This quiz session has already ended.');
    }

    // Check reconnect token first
    if (params.reconnectToken) {
      const existingStudent = this.db
        .prepare('SELECT id, display_name, reconnect_token FROM students WHERE reconnect_token = ?')
        .get(params.reconnectToken) as
        | { id: string; display_name: string; reconnect_token: string }
        | undefined;

      if (existingStudent) {
        const participant = this.db
          .prepare(
            'SELECT id FROM session_participants WHERE session_id = ? AND student_id = ?'
          )
          .get(session.id, existingStudent.id);

        if (participant) {
          this.db
            .prepare(
              `UPDATE session_participants
               SET is_connected = 1, socket_id = ?, last_seen_at = datetime('now')
               WHERE session_id = ? AND student_id = ?`
            )
            .run(params.socketId ?? null, session.id, existingStudent.id);

          this.broadcastLobbyUpdate(session.id);

          return {
            sessionId: session.id,
            studentId: existingStudent.id,
            studentName: existingStudent.display_name,
            reconnectToken: existingStudent.reconnect_token,
            reconnected: true,
            sessionStatus: session.status,
          };
        }
      }
    }

    const trimmedName = params.studentName.trim();
    if (trimmedName.length < 1 || trimmedName.length > 32) {
      throw new Error('Nickname must be between 1 and 32 characters.');
    }

    // Check duplicate nickname in same session
    const dupName = this.db
      .prepare(
        'SELECT student_id FROM session_participants WHERE session_id = ? AND LOWER(student_name) = LOWER(?)'
      )
      .get(session.id, trimmedName) as { student_id: string } | undefined;

    if (dupName) {
      throw new Error('That nickname is already taken in this game. Please choose another.');
    }

    const studentId = crypto.randomUUID();
    const reconnectToken = crypto.randomBytes(24).toString('hex');

    this.db.exec('BEGIN;');
    try {
      this.db
        .prepare('INSERT INTO students (id, display_name, reconnect_token) VALUES (?, ?, ?)')
        .run(studentId, trimmedName, reconnectToken);

      this.db
        .prepare(
          `INSERT INTO session_participants (session_id, student_id, student_name, socket_id, is_connected)
           VALUES (?, ?, ?, ?, 1)`
        )
        .run(session.id, studentId, trimmedName, params.socketId ?? null);

      this.db
        .prepare(
          `INSERT INTO scores (session_id, student_id, total_score, correct_count, incorrect_count, unanswered_count, cumulative_correct_time, average_response_time, accuracy_percentage, current_rank, previous_rank)
           VALUES (?, ?, 0, 0, 0, 0, 0, 0, 0, 0, 0)`
        )
        .run(session.id, studentId);

      this.db.exec('COMMIT;');
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }

    this.broadcastLobbyUpdate(session.id);

    return {
      sessionId: session.id,
      studentId,
      studentName: trimmedName,
      reconnectToken,
      reconnected: false,
      sessionStatus: session.status,
    };
  }

  public markSocketConnected(
    sessionId: string,
    studentId: string,
    socketId: string
  ): void {
    this.db
      .prepare(
        `UPDATE session_participants
         SET is_connected = 1, socket_id = ?, last_seen_at = datetime('now')
         WHERE session_id = ? AND student_id = ?`
      )
      .run(socketId, sessionId, studentId);
    this.broadcastLobbyUpdate(sessionId);
  }

  public markSocketDisconnected(socketId: string): void {
    const row = this.db
      .prepare('SELECT session_id, student_id FROM session_participants WHERE socket_id = ?')
      .get(socketId) as { session_id: string; student_id: string } | undefined;
    if (!row) return;

    this.db
      .prepare(
        `UPDATE session_participants
         SET is_connected = 0, socket_id = NULL, last_seen_at = datetime('now')
         WHERE session_id = ? AND student_id = ?`
      )
      .run(row.session_id, row.student_id);
    this.broadcastLobbyUpdate(row.session_id);
  }

  public getParticipants(sessionId: string) {
    return this.db
      .prepare(
        `SELECT sp.student_id as studentId, sp.student_name as studentName,
                sp.is_connected as isConnected, sp.joined_at as joinedAt,
                sp.current_streak as currentStreak, sp.longest_streak as longestStreak
         FROM session_participants sp
         WHERE sp.session_id = ?
         ORDER BY sp.joined_at ASC`
      )
      .all(sessionId) as Array<{
      studentId: string;
      studentName: string;
      isConnected: number;
      joinedAt: string;
      currentStreak: number;
      longestStreak: number;
    }>;
  }

  public startQuiz(sessionId: string): SessionQuestionView {
    const session = this.getSessionById(sessionId);
    if (!session) throw new Error('Session not found');
    assertValidTransition(session.status, 'QUESTION_ACTIVE');

    this.db
      .prepare("UPDATE quiz_sessions SET started_at = datetime('now') WHERE id = ?")
      .run(sessionId);

    return this.launchQuestionAtIndex(sessionId, 0);
  }

  public nextQuestion(sessionId: string): {
    finished: boolean;
    question?: SessionQuestionView;
  } {
    const session = this.getSessionById(sessionId);
    if (!session) throw new Error('Session not found');

    const totalRow = this.db
      .prepare('SELECT COUNT(*) as cnt FROM session_questions WHERE session_id = ?')
      .get(sessionId) as { cnt: number };
    const totalQuestions = totalRow?.cnt ?? 0;

    const nextIdx = session.current_question_index + 1;
    if (nextIdx >= totalQuestions) {
      this.completeQuiz(sessionId);
      return { finished: true };
    }

    assertValidTransition(session.status, 'QUESTION_ACTIVE');
    const qView = this.launchQuestionAtIndex(sessionId, nextIdx);
    return { finished: false, question: qView };
  }

  private launchQuestionAtIndex(sessionId: string, index: number): SessionQuestionView {
    this.clearTimer(sessionId);

    const sq = this.getSessionQuestionByIndex(sessionId, index);
    if (!sq) {
      throw new Error(`Question at index ${index} not found`);
    }

    const nowMs = Date.now();
    this.db
      .prepare(
        `UPDATE quiz_sessions
         SET status = 'QUESTION_ACTIVE',
             current_question_index = ?,
             question_started_at_ms = ?,
             paused_remaining_ms = NULL
         WHERE id = ?`
      )
      .run(index, nowMs, sessionId);

    const durationMs = sq.timerSeconds * 1000;
    this.scheduleQuestionCloseTimer(sessionId, durationMs);

    const payload = {
      status: 'QUESTION_ACTIVE' as SessionStatus,
      question: sq,
      serverNowMs: nowMs,
      questionStartedAtMs: nowMs,
      endsAtMs: nowMs + durationMs,
      answeredCount: 0,
      totalParticipants: this.getParticipants(sessionId).length,
    };

    this.emitToSession(sessionId, 'quiz:question_started', payload);
    return sq;
  }

  public pauseQuiz(sessionId: string): { remainingMs: number } {
    const session = this.getSessionById(sessionId);
    if (!session) throw new Error('Session not found');
    assertValidTransition(session.status, 'PAUSED');

    const sq = this.getSessionQuestionByIndex(sessionId, session.current_question_index);
    if (!sq || !session.question_started_at_ms) {
      throw new Error('No active question to pause');
    }

    const elapsedMs = Date.now() - session.question_started_at_ms;
    const remainingMs = Math.max(0, sq.timerSeconds * 1000 - elapsedMs);

    this.clearTimer(sessionId);
    this.db
      .prepare(
        `UPDATE quiz_sessions
         SET status = 'PAUSED', paused_remaining_ms = ?
         WHERE id = ?`
      )
      .run(remainingMs, sessionId);

    this.emitToSession(sessionId, 'quiz:paused', {
      status: 'PAUSED',
      remainingMs,
    });

    return { remainingMs };
  }

  public resumeQuiz(sessionId: string): { endsAtMs: number } {
    const session = this.getSessionById(sessionId);
    if (!session) throw new Error('Session not found');
    assertValidTransition(session.status, 'QUESTION_ACTIVE');

    const sq = this.getSessionQuestionByIndex(sessionId, session.current_question_index);
    if (!sq) throw new Error('No paused question to resume');

    const remainingMs = Math.max(1000, session.paused_remaining_ms ?? sq.timerSeconds * 1000);
    const totalMs = sq.timerSeconds * 1000;
    const nowMs = Date.now();
    // Adjust virtual started_at_ms so remainingTime calculation remains accurate
    const virtualStartedAtMs = nowMs - (totalMs - remainingMs);

    this.db
      .prepare(
        `UPDATE quiz_sessions
         SET status = 'QUESTION_ACTIVE',
             question_started_at_ms = ?,
             paused_remaining_ms = NULL
         WHERE id = ?`
      )
      .run(virtualStartedAtMs, sessionId);

    this.scheduleQuestionCloseTimer(sessionId, remainingMs);

    const endsAtMs = nowMs + remainingMs;
    this.emitToSession(sessionId, 'quiz:resumed', {
      status: 'QUESTION_ACTIVE',
      serverNowMs: nowMs,
      questionStartedAtMs: virtualStartedAtMs,
      endsAtMs,
      remainingMs,
    });

    return { endsAtMs };
  }

  public submitAnswer(params: {
    sessionId: string;
    studentId: string;
    selectedOptionKey?: 'A' | 'B' | 'C' | 'D';
    activityPayload?: Record<string, unknown>;
  }): {
    accepted: boolean;
    responseTimeSeconds: number;
  } {
    const session = this.getSessionById(params.sessionId);
    if (!session) throw new Error('Session not found');

    if (session.status !== 'QUESTION_ACTIVE') {
      throw new Error('Answers can only be submitted while a question is active');
    }

    const participant = this.db
      .prepare(
        'SELECT current_streak, longest_streak FROM session_participants WHERE session_id = ? AND student_id = ?'
      )
      .get(params.sessionId, params.studentId) as
      | { current_streak: number; longest_streak: number }
      | undefined;

    if (!participant) {
      throw new Error('Student is not registered in this session');
    }

    const sq = this.getSessionQuestionByIndex(params.sessionId, session.current_question_index);
    if (!sq || !session.question_started_at_ms) {
      throw new Error('Active question not found');
    }

    // Check duplicate submission
    const existing = this.db
      .prepare(
        'SELECT id FROM student_responses WHERE session_question_id = ? AND student_id = ?'
      )
      .get(sq.sessionQuestionId, params.studentId);
    if (existing) {
      throw new Error('You have already submitted an answer for this question');
    }

    const nowMs = Date.now();
    const totalTimeSec = sq.timerSeconds;
    const totalTimeMs = totalTimeSec * 1000;
    const elapsedMs = Math.max(0, nowMs - session.question_started_at_ms);

    // Reject late submissions (allow 350ms network jitter grace window only when status is still active)
    if (elapsedMs > totalTimeMs + 350) {
      throw new Error('Time expired before your answer reached the server');
    }

    const responseTimeSeconds = Number(Math.min(totalTimeSec, elapsedMs / 1000).toFixed(2));
    const remainingTimeSeconds = Math.max(0, totalTimeSec - responseTimeSeconds);

    // Determine correctness & canonical option key
    const settings = JSON.parse(session.settings_json) as SessionSettings;
    const correctOptionRow = this.db
      .prepare('SELECT option_key FROM question_options WHERE question_id = ? AND is_correct = 1')
      .get(sq.questionId) as { option_key: 'A' | 'B' | 'C' | 'D' };

    let canonicalSelectedKey: 'A' | 'B' | 'C' | 'D' | null = null;
    let isCorrect = false;

    if (sq.questionType === 'activity' && params.activityPayload) {
      const validation = this.validateActivitySubmission(
        sq.activityType,
        params.activityPayload,
        sq.activityConfig
      );
      isCorrect = validation.isCorrect;
      canonicalSelectedKey = isCorrect ? correctOptionRow.option_key : validation.mappedOptionKey;
    } else if (params.selectedOptionKey) {
      const mapped = sq.options.find((o) => o.displayKey === params.selectedOptionKey);
      if (!mapped) {
        throw new Error('Invalid answer option selected');
      }
      canonicalSelectedKey = mapped.originalKey;
      isCorrect = canonicalSelectedKey === correctOptionRow.option_key;
    } else {
      throw new Error('No answer provided');
    }

    const scoreResult = calculateQuestionScore({
      isCorrect,
      remainingTimeSeconds,
      totalQuestionTimeSeconds: totalTimeSec,
      previousStreak: participant.current_streak,
      enableSpeedBonus: settings.enableSpeedBonus,
      enableStreakBonus: settings.enableStreakBonus,
    });

    const newLongestStreak = Math.max(participant.longest_streak, scoreResult.newStreak);

    this.db.exec('BEGIN;');
    try {
      this.db
        .prepare(
          `INSERT INTO student_responses (
            session_id, session_question_id, student_id, selected_option_key,
            activity_payload_json, is_correct, response_status, response_time_seconds,
            base_points, speed_bonus, streak_bonus, total_points, submitted_at_ms
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          params.sessionId,
          sq.sessionQuestionId,
          params.studentId,
          canonicalSelectedKey,
          params.activityPayload ? JSON.stringify(params.activityPayload) : null,
          isCorrect ? 1 : 0,
          isCorrect ? 'CORRECT' : 'INCORRECT',
          responseTimeSeconds,
          scoreResult.basePoints,
          scoreResult.speedBonus,
          scoreResult.streakBonus,
          scoreResult.totalPoints,
          nowMs
        );

      this.db
        .prepare(
          `UPDATE session_participants
           SET current_streak = ?, longest_streak = ?, last_seen_at = datetime('now')
           WHERE session_id = ? AND student_id = ?`
        )
        .run(scoreResult.newStreak, newLongestStreak, params.sessionId, params.studentId);

      this.db.exec('COMMIT;');
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }

    const counts = this.getAnswerProgress(params.sessionId, sq.sessionQuestionId);
    this.emitToSession(params.sessionId, 'quiz:answer_count', counts);

    // If all connected participants answered, auto-close question cleanly
    if (counts.totalConnected > 0 && counts.answeredCount >= counts.totalConnected) {
      this.closeCurrentQuestion(params.sessionId);
    }

    return { accepted: true, responseTimeSeconds };
  }

  public closeCurrentQuestion(sessionId: string): void {
    const session = this.getSessionById(sessionId);
    if (!session) return;
    if (session.status !== 'QUESTION_ACTIVE' && session.status !== 'PAUSED') {
      return;
    }

    this.clearTimer(sessionId);
    assertValidTransition(session.status, 'QUESTION_CLOSED');

    const sq = this.getSessionQuestionByIndex(sessionId, session.current_question_index);
    if (sq) {
      this.recordUnansweredAndRecomputeScores(sessionId, sq.sessionQuestionId);
    }

    this.db
      .prepare("UPDATE quiz_sessions SET status = 'QUESTION_CLOSED' WHERE id = ?")
      .run(sessionId);

    this.emitToSession(sessionId, 'quiz:question_closed', {
      status: 'QUESTION_CLOSED',
      questionIndex: session.current_question_index,
    });
  }

  public revealAnswer(sessionId: string) {
    const session = this.getSessionById(sessionId);
    if (!session) throw new Error('Session not found');

    if (session.status === 'QUESTION_ACTIVE' || session.status === 'PAUSED') {
      this.closeCurrentQuestion(sessionId);
    }

    const freshSession = this.getSessionById(sessionId)!;
    assertValidTransition(freshSession.status, 'ANSWER_REVEAL');

    const sq = this.getSessionQuestionByIndex(sessionId, freshSession.current_question_index);
    if (!sq) throw new Error('Question not found');

    const questionMeta = this.db
      .prepare('SELECT explanation, visual_type, activity_config_json FROM questions WHERE id = ?')
      .get(sq.questionId) as {
      explanation: string;
      visual_type: string | null;
      activity_config_json: string | null;
    };

    const correctOpt = this.db
      .prepare('SELECT option_key, option_text FROM question_options WHERE question_id = ? AND is_correct = 1')
      .get(sq.questionId) as { option_key: 'A' | 'B' | 'C' | 'D'; option_text: string };

    const matchingDisplayOpt = sq.options.find((o) => o.originalKey === correctOpt.option_key);

    const responses = this.db
      .prepare(
        `SELECT student_id, selected_option_key, is_correct, response_status,
                response_time_seconds, base_points, speed_bonus, streak_bonus, total_points
         FROM student_responses
         WHERE session_question_id = ?`
      )
      .all(sq.sessionQuestionId) as Array<{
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

    // Distribution mapped to display keys A, B, C, D
    const distribution: Record<'A' | 'B' | 'C' | 'D', number> = { A: 0, B: 0, C: 0, D: 0 };
    let correctCount = 0;
    let unansweredCount = 0;

    for (const r of responses) {
      if (r.response_status === 'CORRECT') correctCount++;
      if (r.response_status === 'UNANSWERED' || !r.selected_option_key) {
        unansweredCount++;
      } else {
        const disp = sq.options.find((o) => o.originalKey === r.selected_option_key);
        if (disp) {
          distribution[disp.displayKey] += 1;
        }
      }
    }

    const totalParticipants = responses.length || this.getParticipants(sessionId).length;
    const classroomAccuracy =
      totalParticipants > 0 ? Number(((correctCount / totalParticipants) * 100).toFixed(1)) : 0;

    const settings = JSON.parse(freshSession.settings_json) as SessionSettings;

    this.db
      .prepare("UPDATE quiz_sessions SET status = 'ANSWER_REVEAL' WHERE id = ?")
      .run(sessionId);

    const leaderboard = this.getLeaderboard(sessionId);
    const rankMap = new Map(leaderboard.map((l) => [l.studentId, l]));

    const revealPayload = {
      status: 'ANSWER_REVEAL' as SessionStatus,
      questionIndex: freshSession.current_question_index,
      questionCode: sq.questionCode,
      correctDisplayKey: matchingDisplayOpt?.displayKey ?? correctOpt.option_key,
      correctOriginalKey: correctOpt.option_key,
      correctOptionText: correctOpt.option_text,
      explanation: settings.enableExplanations ? questionMeta.explanation : null,
      visualType: questionMeta.visual_type,
      activityConfig: questionMeta.activity_config_json
        ? JSON.parse(questionMeta.activity_config_json)
        : null,
      distribution,
      unansweredCount,
      correctCount,
      totalParticipants,
      classroomAccuracy,
    };

    // Emit shared reveal to host/projector room and personalized reveal to each connected student
    if (this.io) {
      this.io.to(`host:${sessionId}`).emit('quiz:answer_reveal', revealPayload);

      const participants = this.db
        .prepare('SELECT student_id, socket_id, current_streak FROM session_participants WHERE session_id = ?')
        .all(sessionId) as Array<{ student_id: string; socket_id: string | null; current_streak: number }>;

      const responseByStudent = new Map(responses.map((r) => [r.student_id, r]));
      for (const p of participants) {
        if (!p.socket_id) continue;
        const r = responseByStudent.get(p.student_id);
        const lb = rankMap.get(p.student_id);
        this.io.to(p.socket_id).emit('quiz:answer_reveal', {
          ...revealPayload,
          studentFeedback: {
            responseStatus: r?.response_status ?? 'UNANSWERED',
            isCorrect: r?.is_correct === 1,
            basePoints: r?.base_points ?? 0,
            speedBonus: r?.speed_bonus ?? 0,
            streakBonus: r?.streak_bonus ?? 0,
            totalPointsEarned: r?.total_points ?? 0,
            responseTimeSeconds: r?.response_time_seconds ?? 0,
            totalScore: lb?.totalScore ?? 0,
            accuracyPercentage: lb?.accuracyPercentage ?? 0,
            currentStreak: p.current_streak,
            rank: lb?.rank ?? 0,
            rankMovement: lb?.rankMovement ?? 0,
          },
        });
      }
    }

    return revealPayload;
  }

  public showLeaderboard(sessionId: string): LeaderboardEntry[] {
    const session = this.getSessionById(sessionId);
    if (!session) throw new Error('Session not found');
    assertValidTransition(session.status, 'LEADERBOARD');

    this.db
      .prepare("UPDATE quiz_sessions SET status = 'LEADERBOARD' WHERE id = ?")
      .run(sessionId);

    const leaderboard = this.getLeaderboard(sessionId);
    this.emitToSession(sessionId, 'quiz:leaderboard', {
      status: 'LEADERBOARD',
      leaderboard,
    });
    return leaderboard;
  }

  public completeQuiz(sessionId: string): {
    leaderboard: LeaderboardEntry[];
    badgesByStudent: Record<string, BadgeAward[]>;
  } {
    const session = this.getSessionById(sessionId);
    if (!session) throw new Error('Session not found');

    this.clearTimer(sessionId);

    // Ensure if current question was active/paused, unanswered records are saved
    if (session.status === 'QUESTION_ACTIVE' || session.status === 'PAUSED') {
      const sq = this.getSessionQuestionByIndex(sessionId, session.current_question_index);
      if (sq) {
        this.recordUnansweredAndRecomputeScores(sessionId, sq.sessionQuestionId);
      }
    }

    if (session.status !== 'COMPLETED') {
      assertValidTransition(session.status, 'COMPLETED');
      this.db
        .prepare(
          "UPDATE quiz_sessions SET status = 'COMPLETED', completed_at = datetime('now') WHERE id = ?"
        )
        .run(sessionId);
    }

    const leaderboard = this.getLeaderboard(sessionId);
    const badgesByStudent = evaluateAndSaveBadges(this.db, sessionId);

    const summary = {
      completedAt: new Date().toISOString(),
      podium: leaderboard.slice(0, 3),
      totalParticipants: leaderboard.length,
    };

    this.db
      .prepare(
        `INSERT OR REPLACE INTO session_results (session_id, summary_json, generated_at)
         VALUES (?, ?, datetime('now'))`
      )
      .run(sessionId, JSON.stringify(summary));

    this.emitToSession(sessionId, 'quiz:completed', {
      status: 'COMPLETED',
      leaderboard,
      podium: leaderboard.slice(0, 3),
      badgesByStudent,
    });

    return { leaderboard, badgesByStudent };
  }

  public getLeaderboard(sessionId: string): LeaderboardEntry[] {
    const rows = this.db
      .prepare(
        `SELECT sp.student_id, sp.student_name, sp.is_connected,
                sp.current_streak, sp.longest_streak,
                sc.total_score, sc.correct_count, sc.incorrect_count, sc.unanswered_count,
                sc.cumulative_correct_time, sc.average_response_time, sc.accuracy_percentage,
                sc.current_rank, sc.previous_rank
         FROM session_participants sp
         JOIN scores sc ON sc.session_id = sp.session_id AND sc.student_id = sp.student_id
         WHERE sp.session_id = ?`
      )
      .all(sessionId) as Array<{
      student_id: string;
      student_name: string;
      is_connected: number;
      current_streak: number;
      longest_streak: number;
      total_score: number;
      correct_count: number;
      incorrect_count: number;
      unanswered_count: number;
      cumulative_correct_time: number;
      average_response_time: number;
      accuracy_percentage: number;
      current_rank: number;
      previous_rank: number;
    }>;

    return rankLeaderboardEntries(
      rows.map((r) => ({
        studentId: r.student_id,
        studentName: r.student_name,
        totalScore: r.total_score,
        correctCount: r.correct_count,
        incorrectCount: r.incorrect_count,
        unansweredCount: r.unanswered_count,
        accuracyPercentage: r.accuracy_percentage,
        currentStreak: r.current_streak,
        longestStreak: r.longest_streak,
        averageResponseTime: r.average_response_time,
        cumulativeCorrectTime: r.cumulative_correct_time,
        previousRank: r.previous_rank,
        isConnected: r.is_connected === 1,
      }))
    );
  }

  public getStudentReconnectState(sessionId: string, studentId: string) {
    const session = this.getSessionById(sessionId);
    if (!session) throw new Error('Session not found');

    const leaderboard = this.getLeaderboard(sessionId);
    const myRank = leaderboard.find((l) => l.studentId === studentId);
    const badges = this.db
      .prepare(
        'SELECT badge_code as badgeCode, badge_name as badgeName, badge_description as badgeDescription FROM achievements WHERE session_id = ? AND student_id = ?'
      )
      .all(sessionId, studentId) as unknown as BadgeAward[];

    const currentQuestion =
      session.current_question_index >= 0
        ? this.getSessionQuestionByIndex(sessionId, session.current_question_index)
        : null;

    let alreadyAnsweredCurrent = false;
    if (currentQuestion) {
      const existing = this.db
        .prepare(
          'SELECT id FROM student_responses WHERE session_question_id = ? AND student_id = ?'
        )
        .get(currentQuestion.sessionQuestionId, studentId);
      alreadyAnsweredCurrent = Boolean(existing);
    }

    let remainingMs = 0;
    if (currentQuestion) {
      if (session.status === 'PAUSED' && session.paused_remaining_ms !== null) {
        remainingMs = session.paused_remaining_ms;
      } else if (session.status === 'QUESTION_ACTIVE' && session.question_started_at_ms) {
        remainingMs = Math.max(
          0,
          currentQuestion.timerSeconds * 1000 - (Date.now() - session.question_started_at_ms)
        );
      }
    }

    // Only expose reveal details if session is in ANSWER_REVEAL, LEADERBOARD, or COMPLETED
    let revealInfo: Record<string, unknown> | null = null;
    if (
      currentQuestion &&
      (session.status === 'ANSWER_REVEAL' || session.status === 'LEADERBOARD')
    ) {
      const correctOpt = this.db
        .prepare('SELECT option_key, option_text FROM question_options WHERE question_id = ? AND is_correct = 1')
        .get(currentQuestion.questionId) as { option_key: 'A' | 'B' | 'C' | 'D'; option_text: string };
      const qMeta = this.db
        .prepare('SELECT explanation, visual_type FROM questions WHERE id = ?')
        .get(currentQuestion.questionId) as { explanation: string; visual_type: string | null };
      const disp = currentQuestion.options.find((o) => o.originalKey === correctOpt.option_key);
      const myResp = this.db
        .prepare(
          'SELECT response_status, is_correct, total_points, response_time_seconds FROM student_responses WHERE session_question_id = ? AND student_id = ?'
        )
        .get(currentQuestion.sessionQuestionId, studentId) as
        | {
            response_status: string;
            is_correct: number;
            total_points: number;
            response_time_seconds: number;
          }
        | undefined;

      revealInfo = {
        correctDisplayKey: disp?.displayKey ?? correctOpt.option_key,
        correctOptionText: correctOpt.option_text,
        explanation: qMeta.explanation,
        visualType: qMeta.visual_type,
        studentFeedback: myResp
          ? {
              responseStatus: myResp.response_status,
              isCorrect: myResp.is_correct === 1,
              totalPointsEarned: myResp.total_points,
              responseTimeSeconds: myResp.response_time_seconds,
              totalScore: myRank?.totalScore ?? 0,
              accuracyPercentage: myRank?.accuracyPercentage ?? 0,
              currentStreak: myRank?.currentStreak ?? 0,
              rank: myRank?.rank ?? 0,
            }
          : null,
      };
    }

    // Student-specific weak topics for final screen
    let recommendedRevisionTopics: string[] = [];
    if (session.status === 'COMPLETED') {
      const rows = this.db
        .prepare(
          `SELECT q.topic,
                  SUM(CASE WHEN sr.response_status = 'CORRECT' THEN 1 ELSE 0 END) as correct_cnt,
                  COUNT(*) as total_cnt
           FROM session_questions sq
           JOIN questions q ON q.id = sq.question_id
           LEFT JOIN student_responses sr ON sr.session_question_id = sq.id AND sr.student_id = ?
           WHERE sq.session_id = ?
           GROUP BY q.topic`
        )
        .all(studentId, sessionId) as Array<{
        topic: string;
        correct_cnt: number;
        total_cnt: number;
      }>;
      recommendedRevisionTopics = rows
        .filter((r) => r.total_cnt > 0 && r.correct_cnt / r.total_cnt < 0.7)
        .map((r) => r.topic);
    }

    return {
      sessionId: session.id,
      title: session.title,
      pinCode: session.pin_code,
      status: session.status,
      settings: JSON.parse(session.settings_json),
      currentQuestion,
      alreadyAnsweredCurrent,
      remainingMs,
      serverNowMs: Date.now(),
      me: myRank ?? null,
      badges,
      leaderboard: session.status === 'LEADERBOARD' || session.status === 'COMPLETED' ? leaderboard : [],
      revealInfo,
      recommendedRevisionTopics,
    };
  }

  private recordUnansweredAndRecomputeScores(
    sessionId: string,
    sessionQuestionId: number
  ): void {
    const participants = this.db
      .prepare('SELECT student_id FROM session_participants WHERE session_id = ?')
      .all(sessionId) as Array<{ student_id: string }>;

    const findResp = this.db.prepare(
      'SELECT id FROM student_responses WHERE session_question_id = ? AND student_id = ?'
    );
    const insertUnanswered = this.db.prepare(`
      INSERT INTO student_responses (
        session_id, session_question_id, student_id, selected_option_key,
        is_correct, response_status, response_time_seconds,
        base_points, speed_bonus, streak_bonus, total_points
      ) VALUES (?, ?, ?, NULL, 0, 'UNANSWERED', 0, 0, 0, 0, 0)
    `);
    const resetStreak = this.db.prepare(
      'UPDATE session_participants SET current_streak = 0 WHERE session_id = ? AND student_id = ?'
    );

    this.db.exec('BEGIN;');
    try {
      for (const p of participants) {
        const resp = findResp.get(sessionQuestionId, p.student_id);
        if (!resp) {
          insertUnanswered.run(sessionId, sessionQuestionId, p.student_id);
          resetStreak.run(sessionId, p.student_id);
        }
      }

      // Recompute aggregate scores for all participants
      const statsRows = this.db
        .prepare(
          `SELECT student_id,
                  COALESCE(SUM(total_points), 0) as total_score,
                  SUM(CASE WHEN response_status = 'CORRECT' THEN 1 ELSE 0 END) as correct_count,
                  SUM(CASE WHEN response_status = 'INCORRECT' THEN 1 ELSE 0 END) as incorrect_count,
                  SUM(CASE WHEN response_status = 'UNANSWERED' THEN 1 ELSE 0 END) as unanswered_count,
                  COALESCE(SUM(CASE WHEN response_status = 'CORRECT' THEN response_time_seconds ELSE 0 END), 0) as cumulative_correct_time,
                  COALESCE(AVG(CASE WHEN response_status != 'UNANSWERED' THEN response_time_seconds END), 0) as avg_time,
                  COUNT(*) as total_answered_rows
           FROM student_responses
           WHERE session_id = ?
           GROUP BY student_id`
        )
        .all(sessionId) as Array<{
        student_id: string;
        total_score: number;
        correct_count: number;
        incorrect_count: number;
        unanswered_count: number;
        cumulative_correct_time: number;
        avg_time: number;
        total_answered_rows: number;
      }>;

      const updateScore = this.db.prepare(`
        UPDATE scores
        SET total_score = ?,
            correct_count = ?,
            incorrect_count = ?,
            unanswered_count = ?,
            cumulative_correct_time = ?,
            average_response_time = ?,
            accuracy_percentage = ?,
            previous_rank = CASE WHEN current_rank > 0 THEN current_rank ELSE previous_rank END,
            updated_at = datetime('now')
        WHERE session_id = ? AND student_id = ?
      `);

      for (const st of statsRows) {
        const accuracy =
          st.total_answered_rows > 0
            ? Number(((st.correct_count / st.total_answered_rows) * 100).toFixed(1))
            : 0;
        updateScore.run(
          st.total_score,
          st.correct_count,
          st.incorrect_count,
          st.unanswered_count,
          Number(st.cumulative_correct_time.toFixed(2)),
          Number(st.avg_time.toFixed(2)),
          accuracy,
          sessionId,
          st.student_id
        );
      }

      // Compute & persist ranks
      const ranked = this.getLeaderboard(sessionId);
      const updateRank = this.db.prepare(
        'UPDATE scores SET current_rank = ? WHERE session_id = ? AND student_id = ?'
      );
      for (const r of ranked) {
        updateRank.run(r.rank, sessionId, r.studentId);
      }

      this.db.exec('COMMIT;');
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }
  }

  private validateActivitySubmission(
    activityType: string | null,
    payload: Record<string, unknown>,
    config: Record<string, unknown> | null
  ): { isCorrect: boolean; mappedOptionKey: 'A' | 'B' | 'C' | 'D' } {
    if (activityType === 'attention-click') {
      const selected = String(payload.selectedToken || '').trim().toLowerCase();
      const correct = String(config?.correctToken || 'cat').trim().toLowerCase();
      if (selected === correct) return { isCorrect: true, mappedOptionKey: 'A' };
      if (selected === 'milk') return { isCorrect: false, mappedOptionKey: 'B' };
      if (selected === 'drank') return { isCorrect: false, mappedOptionKey: 'C' };
      return { isCorrect: false, mappedOptionKey: 'D' };
    }

    if (activityType === 'order-components') {
      const order = Array.isArray(payload.order) ? payload.order.map(String) : [];
      const correctOrder = Array.isArray(config?.correctOrder)
        ? config.correctOrder.map(String)
        : [
            'Token Embedding and Positional Information',
            'Self-Attention',
            'Feed-Forward Network',
            'Output Representation',
          ];
      const match =
        order.length === correctOrder.length &&
        order.every((item, idx) => item === correctOrder[idx]);
      return { isCorrect: match, mappedOptionKey: match ? 'A' : 'B' };
    }

    if (activityType === 'qkv-match') {
      const matches = (payload.matches || {}) as Record<string, string>;
      const isCorrect =
        matches.Query === 'Information you are searching for' &&
        matches.Key === 'Catalogue information used to identify relevant books' &&
        matches.Value === 'Actual information contained in the books';
      return { isCorrect, mappedOptionKey: isCorrect ? 'A' : 'B' };
    }

    if (activityType === 'attention-weight-bar') {
      const selected = String(payload.selectedToken || '').trim().toLowerCase();
      if (selected === 'cat') return { isCorrect: true, mappedOptionKey: 'A' };
      if (selected === 'milk') return { isCorrect: false, mappedOptionKey: 'B' };
      if (selected === 'drank') return { isCorrect: false, mappedOptionKey: 'C' };
      return { isCorrect: false, mappedOptionKey: 'D' };
    }

    if (activityType === 'architecture-match') {
      const matches = (payload.matches || {}) as Record<string, string>;
      const isCorrect =
        matches.BERT === 'Encoder-only Transformer' &&
        matches.GPT === 'Decoder-only Transformer' &&
        matches.T5 === 'Encoder-decoder Transformer';
      return { isCorrect, mappedOptionKey: isCorrect ? 'A' : 'B' };
    }

    return { isCorrect: false, mappedOptionKey: 'B' };
  }

  public getSessionQuestionByIndex(
    sessionId: string,
    index: number
  ): SessionQuestionView | null {
    const totalRow = this.db
      .prepare('SELECT COUNT(*) as cnt FROM session_questions WHERE session_id = ?')
      .get(sessionId) as { cnt: number };

    const row = this.db
      .prepare(
        `SELECT sq.id as sq_id, sq.order_index, sq.timer_seconds, sq.shuffled_options_json,
                q.id as question_id, q.question_code, q.question_type, q.activity_type,
                q.topic, q.difficulty, q.question_text, q.visual_type, q.activity_config_json
         FROM session_questions sq
         JOIN questions q ON q.id = sq.question_id
         WHERE sq.session_id = ? AND sq.order_index = ?`
      )
      .get(sessionId, index) as
      | {
          sq_id: number;
          order_index: number;
          timer_seconds: number;
          shuffled_options_json: string;
          question_id: number;
          question_code: string;
          question_type: 'mcq' | 'activity';
          activity_type: string | null;
          topic: string;
          difficulty: string;
          question_text: string;
          visual_type: string | null;
          activity_config_json: string | null;
        }
      | undefined;

    if (!row) return null;

    return {
      sessionQuestionId: row.sq_id,
      orderIndex: row.order_index,
      totalQuestions: totalRow?.cnt ?? 0,
      questionId: row.question_id,
      questionCode: row.question_code,
      questionType: row.question_type,
      activityType: row.activity_type,
      topic: row.topic,
      difficulty: row.difficulty,
      questionText: row.question_text,
      timerSeconds: row.timer_seconds,
      visualType: row.visual_type,
      activityConfig: row.activity_config_json ? JSON.parse(row.activity_config_json) : null,
      options: JSON.parse(row.shuffled_options_json) as ShuffledOption[],
    };
  }

  public getAnswerProgress(sessionId: string, sessionQuestionId: number) {
    const answeredRow = this.db
      .prepare('SELECT COUNT(*) as cnt FROM student_responses WHERE session_question_id = ?')
      .get(sessionQuestionId) as { cnt: number };
    const totalRow = this.db
      .prepare('SELECT COUNT(*) as cnt FROM session_participants WHERE session_id = ?')
      .get(sessionId) as { cnt: number };
    const connectedRow = this.db
      .prepare(
        'SELECT COUNT(*) as cnt FROM session_participants WHERE session_id = ? AND is_connected = 1'
      )
      .get(sessionId) as { cnt: number };

    return {
      answeredCount: answeredRow?.cnt ?? 0,
      totalParticipants: totalRow?.cnt ?? 0,
      totalConnected: connectedRow?.cnt ?? 0,
    };
  }

  private transitionState(sessionId: string, target: SessionStatus): void {
    const session = this.getSessionById(sessionId);
    if (!session) throw new Error('Session not found');
    assertValidTransition(session.status, target);
    this.db
      .prepare('UPDATE quiz_sessions SET status = ? WHERE id = ?')
      .run(target, sessionId);
  }

  private scheduleQuestionCloseTimer(sessionId: string, delayMs: number): void {
    this.clearTimer(sessionId);
    const timeout = setTimeout(() => {
      try {
        this.closeCurrentQuestion(sessionId);
      } catch (err) {
        console.error(`[QuizTimer] Failed to close question for ${sessionId}:`, err);
      }
    }, Math.max(500, delayMs));
    this.activeTimers.set(sessionId, {
      timeout,
      deadlineMs: Date.now() + delayMs,
    });
  }

  public clearTimer(sessionId: string): void {
    const handle = this.activeTimers.get(sessionId);
    if (handle) {
      clearTimeout(handle.timeout);
      this.activeTimers.delete(sessionId);
    }
  }

  public clearAllTimers(): void {
    for (const [id, handle] of this.activeTimers.entries()) {
      clearTimeout(handle.timeout);
      this.activeTimers.delete(id);
    }
  }

  private broadcastLobbyUpdate(sessionId: string): void {
    const participants = this.getParticipants(sessionId);
    this.emitToSession(sessionId, 'quiz:lobby_update', {
      participants,
      totalParticipants: participants.length,
      connectedCount: participants.filter((p) => p.isConnected === 1).length,
    });
  }

  private emitToSession(sessionId: string, event: string, data: unknown): void {
    if (!this.io) return;
    this.io.to(`session:${sessionId}`).emit(event, data);
  }
}
