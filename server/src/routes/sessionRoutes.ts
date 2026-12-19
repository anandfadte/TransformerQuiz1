import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { DatabaseSync } from 'node:sqlite';
import QRCode from 'qrcode';
import { z } from 'zod';
import { config } from '../config.js';
import { computeSessionAnalytics } from '../engine/analyticsEngine.js';
import {
  generateDetailedResponsesCsv,
  generateStudentPerformanceCsv,
} from '../engine/csvExporter.js';
import { QuizSessionManager } from '../engine/quizSessionManager.js';
import { AuthenticatedRequest, requireHostAuth } from '../middleware/auth.js';
import { DifficultyLevel } from '../types/quiz.js';

const createSessionSchema = z.object({
  title: z.string().trim().min(2).max(120),
  questionIds: z.array(z.number().int().positive()).min(1).max(100),
  settings: z.object({
    randomizeQuestions: z.boolean().default(false),
    randomizeOptions: z.boolean().default(true),
    enableSpeedBonus: z.boolean().default(true),
    enableStreakBonus: z.boolean().default(true),
    enableLeaderboard: z.boolean().default(true),
    enableExplanations: z.boolean().default(true),
    defaultTimerOverride: z.number().int().min(5).max(300).nullable().default(null),
  }),
});

const joinSessionSchema = z.object({
  pinCode: z.string().trim().regex(/^\d{6}$/, 'PIN must be a 6-digit number'),
  studentName: z.string().trim().min(1).max(32),
  reconnectToken: z.string().optional(),
});

export function createSessionRouter(
  db: DatabaseSync,
  manager: QuizSessionManager
): Router {
  const router = Router();

  const pinRateLimiter = rateLimit({
    windowMs: config.pinRateLimitWindowMs,
    max: config.pinRateLimitMaxAttempts,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many PIN attempts. Please wait a moment and try again.' },
  });

  // List sessions for host
  router.get('/', requireHostAuth, (req: AuthenticatedRequest, res) => {
    const sessions = db
      .prepare(
        `SELECT qs.id, qs.title, qs.pin_code as pinCode, qs.status, qs.created_at as createdAt,
                qs.started_at as startedAt, qs.completed_at as completedAt,
                (SELECT COUNT(*) FROM session_participants sp WHERE sp.session_id = qs.id) as participantCount,
                (SELECT COUNT(*) FROM session_questions sq WHERE sq.session_id = qs.id) as questionCount
         FROM quiz_sessions qs
         WHERE qs.host_id = ?
         ORDER BY qs.created_at DESC`
      )
      .all(req.hostUser!.hostId);

    res.json({ sessions });
  });

  // Create session + generate PIN & QR code
  router.post('/', requireHostAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = createSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid session configuration', details: parsed.error.flatten() });
      return;
    }

    try {
      const created = manager.createSession({
        hostId: req.hostUser!.hostId,
        title: parsed.data.title,
        questionIds: parsed.data.questionIds,
        settings: parsed.data.settings,
      });

      const joinUrl = `${config.publicAppUrl}/join?pin=${created.pinCode}`;
      const qrDataUrl = await QRCode.toDataURL(joinUrl, {
        width: 320,
        margin: 2,
        color: { dark: '#0f172a', light: '#ffffff' },
      });

      res.status(201).json({
        ...created,
        joinUrl,
        qrDataUrl,
      });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // Get host session snapshot
  router.get('/:id', requireHostAuth, async (req, res) => {
    const id = String(req.params.id);
    const session = manager.getSessionById(id);
    if (!session) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }

    const participants = manager.getParticipants(session.id);
    const leaderboard = manager.getLeaderboard(session.id);
    const currentQuestion =
      session.current_question_index >= 0
        ? manager.getSessionQuestionByIndex(session.id, session.current_question_index)
        : null;

    const totalQuestionsRow = db
      .prepare('SELECT COUNT(*) as cnt FROM session_questions WHERE session_id = ?')
      .get(session.id) as { cnt: number };

    const joinUrl = `${config.publicAppUrl}/join?pin=${session.pin_code}`;
    const qrDataUrl = await QRCode.toDataURL(joinUrl, { width: 320, margin: 2 });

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

    const answerProgress = currentQuestion
      ? manager.getAnswerProgress(session.id, currentQuestion.sessionQuestionId)
      : { answeredCount: 0, totalParticipants: participants.length, totalConnected: 0 };

    res.json({
      session: {
        id: session.id,
        title: session.title,
        pinCode: session.pin_code,
        status: session.status,
        settings: JSON.parse(session.settings_json),
        currentQuestionIndex: session.current_question_index,
        totalQuestions: totalQuestionsRow?.cnt ?? 0,
        remainingMs,
        serverNowMs: Date.now(),
        joinUrl,
        qrDataUrl,
      },
      participants,
      leaderboard,
      currentQuestion,
      answerProgress,
    });
  });

  // Host quiz controls
  router.post('/:id/start', requireHostAuth, (req, res) => {
    try {
      const q = manager.startQuiz(String(req.params.id));
      res.json({ status: 'QUESTION_ACTIVE', question: q });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  router.post('/:id/pause', requireHostAuth, (req, res) => {
    try {
      const out = manager.pauseQuiz(String(req.params.id));
      res.json({ status: 'PAUSED', ...out });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  router.post('/:id/resume', requireHostAuth, (req, res) => {
    try {
      const out = manager.resumeQuiz(String(req.params.id));
      res.json({ status: 'QUESTION_ACTIVE', ...out });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  router.post('/:id/close-question', requireHostAuth, (req, res) => {
    try {
      manager.closeCurrentQuestion(String(req.params.id));
      res.json({ status: 'QUESTION_CLOSED' });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  router.post('/:id/reveal', requireHostAuth, (req, res) => {
    try {
      const payload = manager.revealAnswer(String(req.params.id));
      res.json(payload);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  router.post('/:id/leaderboard', requireHostAuth, (req, res) => {
    try {
      const leaderboard = manager.showLeaderboard(String(req.params.id));
      res.json({ status: 'LEADERBOARD', leaderboard });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  router.post('/:id/next', requireHostAuth, (req, res) => {
    try {
      const out = manager.nextQuestion(String(req.params.id));
      res.json(out);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  router.post('/:id/terminate', requireHostAuth, (req, res) => {
    try {
      const out = manager.completeQuiz(String(req.params.id));
      res.json({ status: 'COMPLETED', ...out });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // Delete completed (or cancelled) session data
  router.delete('/:id', requireHostAuth, (req, res) => {
    const id = String(req.params.id);
    manager.clearTimer(id);
    const info = db.prepare('DELETE FROM quiz_sessions WHERE id = ?').run(id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    res.json({ deleted: true, sessionId: id });
  });

  // Analytics Dashboard data
  router.get('/:id/analytics', requireHostAuth, (req, res) => {
    try {
      const report = computeSessionAnalytics(db, String(req.params.id), {
        studentId: typeof req.query.studentId === 'string' && req.query.studentId ? req.query.studentId : undefined,
        topic: typeof req.query.topic === 'string' && req.query.topic ? req.query.topic : undefined,
        difficulty:
          typeof req.query.difficulty === 'string' && req.query.difficulty
            ? (req.query.difficulty as DifficultyLevel)
            : undefined,
        questionId:
          typeof req.query.questionId === 'string' && req.query.questionId
            ? Number(req.query.questionId)
            : undefined,
      });
      res.json(report);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  // CSV Exports
  router.get('/:id/export/students', requireHostAuth, (req, res) => {
    try {
      const id = String(req.params.id);
      const csv = generateStudentPerformanceCsv(db, id);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="transformer-quest-students-${id.slice(0, 8)}.csv"`
      );
      res.send(csv);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  router.get('/:id/export/responses', requireHostAuth, (req, res) => {
    try {
      const id = String(req.params.id);
      const csv = generateDetailedResponsesCsv(db, id);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="transformer-quest-responses-${id.slice(0, 8)}.csv"`
      );
      res.send(csv);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  // Public student PIN check (rate limited, no correct answers exposed)
  router.get('/pin/:pinCode/verify', pinRateLimiter, (req, res) => {
    const pinCode = String(req.params.pinCode).trim();
    if (!/^\d{6}$/.test(pinCode)) {
      res.status(400).json({ error: 'PIN must be a 6-digit number' });
      return;
    }

    const session = manager.getSessionByPin(pinCode);
    if (!session) {
      res.status(404).json({ error: 'Game PIN not found. Please verify with your professor.' });
      return;
    }
    if (session.status === 'COMPLETED') {
      res.status(410).json({ error: 'This quiz session has already ended.' });
      return;
    }

    res.json({
      valid: true,
      sessionId: session.id,
      title: session.title,
      status: session.status,
    });
  });

  // Public student join / reconnect
  router.post('/join', pinRateLimiter, (req, res) => {
    const parsed = joinSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid join details' });
      return;
    }

    try {
      const joined = manager.registerOrReconnectStudent(parsed.data);
      const state = manager.getStudentReconnectState(joined.sessionId, joined.studentId);
      res.json({
        ...joined,
        state,
      });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  return router;
}
